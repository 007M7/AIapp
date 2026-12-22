import Foundation
import Security

/// Keychain 封装：账号令牌只落 Keychain，永不进 UserDefaults。
/// 访问属性固定 `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`（47 §1）。
final class KeychainStore {
    static let shared = KeychainStore()

    private let service = "com.aiapp.figure.account"
    private let accessAccount = "account.access"
    private let refreshAccount = "account.refresh"
    private let legacyDefaultsKeys = ["server.token", "account.access_token", "account.refresh_token"]

    func readAccessToken() -> String? { read(accessAccount) ?? migrateLegacy() }
    func readRefreshToken() -> String? { read(refreshAccount) }

    func save(access: String, refresh: String) {
        write(access, account: accessAccount)
        write(refresh, account: refreshAccount)
    }

    func clear() {
        delete(accessAccount)
        delete(refreshAccount)
        legacyDefaultsKeys.forEach { UserDefaults.standard.removeObject(forKey: $0) }
    }

    private func write(_ value: String, account: String) {
        let base: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(base as CFDictionary)
        var item = base
        item[kSecValueData as String] = Data(value.utf8)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    private func read(_ account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private func delete(_ account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
    }

    /// 旧版把 token 明文放在 UserDefaults；首次读取时迁移并清理。
    private func migrateLegacy() -> String? {
        let legacy = UserDefaults.standard.string(forKey: "server.token")
        guard let legacy, !legacy.isEmpty else { return nil }
        write(legacy, account: accessAccount)
        UserDefaults.standard.removeObject(forKey: "server.token")
        return legacy
    }
}

/// 单飞刷新：并发多个 401 只触发一次 `/auth/refresh`。
/// 契约 §3.1：旧 refresh_token 立即作废，复用会吊销整条会话，必须串行。
actor TokenRefresher {
    private var inflight: Task<AuthTokenResponse, Error>?

    func refresh(using operation: @escaping () async throws -> AuthTokenResponse) async throws -> AuthTokenResponse {
        if let inflight { return try await inflight.value }
        let task = Task { try await operation() }
        inflight = task
        do {
            let value = try await task.value
            inflight = nil
            return value
        } catch {
            inflight = nil
            throw error
        }
    }
}

@MainActor
final class AuthSessionStore: ObservableObject {

    enum Phase: Equatable { case loading, signedOut, onboarding, ready }

    static let shared = AuthSessionStore()

    @Published private(set) var phase: Phase = .loading
    @Published private(set) var me: AccountMe?
    @Published private(set) var usage: AccountUsage?
    @Published private(set) var consents: [String: ConsentItem] = [:]
    @Published private(set) var devices: [DeviceDTO] = []
    @Published private(set) var devicesLoaded = false
    @Published private(set) var pairingCode: PairingCodeResponse?
    @Published private(set) var stickersVersion: String?
    @Published private(set) var stickers: [StickerDTO] = []
    @Published private(set) var activeFigureId: String?
    @Published private(set) var activeCharacterId: String
    @Published private(set) var hasXiaojingHistory = false
    @Published private(set) var busy = false
    @Published var lastError: String?

    private let api: AccountAPI
    private let keychain = KeychainStore.shared
    private let refresher = TokenRefresher()
    private var deviceRequest: UUID?
    private var accessToken: String?
    private var refreshToken: String?

    /// Persisted active character (Aimeu v2 meu-first), scoped by account_id to prevent cross-account bleed.
    private static let legacyActiveCharacterKey = "aimeu.activeCharacterId"
    private static func activeCharacterKey(for accountId: String) -> String {
        "aimeu.activeCharacterId.\(accountId)"
    }
    private static func characterNameKey(accountId: String, characterId: String) -> String {
        "aimeu.characterName.\(accountId).\(characterId)"
    }
    private static func figureNameKey(accountId: String, deviceId: String) -> String {
        "aimeu.figureName.\(accountId).\(deviceId)"
    }
    private static func activeFigureKey(for accountId: String) -> String {
        "aimeu.activeFigureId.\(accountId)"
    }

    init(api: AccountAPI = AccountAPI()) {
        self.api = api
        accessToken = keychain.readAccessToken()
        refreshToken = keychain.readRefreshToken()
        let saved = UserDefaults.standard.string(forKey: Self.legacyActiveCharacterKey)
        // Before devices/account are fetched we only trust a known saved id; default is always meu.
        activeCharacterId = (saved.map { AimeuCharacterRegistry.isKnown($0) } ?? false) ? saved! : AimeuCharacterID.meu
    }

    // MARK: - 派生状态

    var resolvedAccountId: String {
        let id = (me?.accountId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return id.isEmpty ? "local" : id
    }

    var hasDevice: Bool { !devices.isEmpty }
    var hasBoundXiaojingDevice: Bool {
        devices.contains { AimeuCharacterRegistry.resolvedCharacterId(for: $0) == AimeuCharacterID.xiaojing }
    }
    var unlockedCharacters: [String] {
        AimeuCharacterRegistry.unlockedCharacters(devices: devices, hasLegacyXiaojingHistory: hasXiaojingHistory)
    }
    var isActiveCharacterReadOnly: Bool {
        activeCharacterId == AimeuCharacterID.xiaojing && !hasBoundXiaojingDevice
    }
    var canSendToActiveCharacter: Bool { !isActiveCharacterReadOnly }

    var activeFigure: DeviceDTO? {
        if let fid = activeFigureId, let found = devices.first(where: { $0.deviceId == fid }) { return found }
        return devices.first(where: { $0.online == true }) ?? devices.first
    }

    /// Independent nickname per bound figure (authoritative cloud `device.name`, local fallback when empty).
    func displayName(for device: DeviceDTO) -> String {
        if let raw = device.name?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty {
            return raw
        }
        if let local = UserDefaults.standard.string(forKey: Self.figureNameKey(accountId: resolvedAccountId, deviceId: device.deviceId))?.trimmingCharacters(in: .whitespacesAndNewlines),
           !local.isEmpty {
            return local
        }
        return AimeuCharacterRegistry.displayName(AimeuCharacterRegistry.resolvedCharacterId(for: device) ?? AimeuCharacterRegistry.defaultCharacterId)
    }

    func setFigureDisplayName(_ name: String, for deviceId: String) {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, !deviceId.isEmpty else { return }
        UserDefaults.standard.set(clean, forKey: Self.figureNameKey(accountId: resolvedAccountId, deviceId: deviceId))
        objectWillChange.send()
    }

    func renameDevice(deviceId: String, name: String) async throws {
        let account = resolvedAccountId
        let cleanName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard account != "local", devices.contains(where: { $0.deviceId == deviceId }) else {
            throw AccountAPIError.server(code: "device_not_found")
        }
        guard (1...10).contains(cleanName.count) else {
            throw AccountAPIError.server(code: "bad_name")
        }
        let request = UUID()
        deviceRequest = request
        defer { if deviceRequest == request { deviceRequest = nil } }
        let updated = try await authorized { token in
            guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
            return try await self.api.renameDevice(token: token, deviceId: deviceId, name: cleanName)
        }
        guard account == resolvedAccountId, deviceRequest == request else {
            throw AccountAPIError.server(code: "request_superseded")
        }
        applyDeviceList(updated)
        setFigureDisplayName(cleanName, for: deviceId)
        if let renamed = updated.first(where: { $0.deviceId == deviceId }) {
            let resolvedChar = AimeuCharacterRegistry.resolvedCharacterId(for: renamed) ?? AimeuCharacterID.xiaojing
            if resolvedChar == AimeuCharacterID.xiaojing || activeFigure?.deviceId == deviceId {
                setCharacterDisplayName(cleanName, for: resolvedChar)
            }
        }
    }

    func startPairing() async throws -> PairingCodeResponse {
        let account = resolvedAccountId
        guard account != "local" else { throw AccountAPIError.unauthorized }
        let code = try await authorized { token in
            guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
            return try await self.api.startPairing(token: token)
        }
        guard account == resolvedAccountId else { throw AccountAPIError.unauthorized }
        pairingCode = code
        return code
    }

    func loadStickers() async {
        let account = resolvedAccountId
        guard account != "local" else { return }
        guard let res = try? await authorized({ token in
            guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
            return try await self.api.stickers(token: token)
        }), account == resolvedAccountId else { return }
        stickersVersion = res.version
        stickers = res.stickers
    }

    func setActiveFigure(_ deviceId: String) {
        guard devices.contains(where: { $0.deviceId == deviceId }) else { return }
        activeFigureId = deviceId
        UserDefaults.standard.set(deviceId, forKey: Self.activeFigureKey(for: resolvedAccountId))
        objectWillChange.send()
    }

    /// Active character's display name. When multiple figures are bound and the active companion
    /// is a figure, return the currently selected figure's independent nickname first.
    var herName: String {
        if activeCharacterId == AimeuCharacterID.xiaojing, let fig = activeFigure {
            return displayName(for: fig)
        }
        let fallback = AimeuCharacterRegistry.displayName(activeCharacterId)
        if let local = UserDefaults.standard.string(forKey: Self.characterNameKey(accountId: resolvedAccountId, characterId: activeCharacterId))?.trimmingCharacters(in: .whitespacesAndNewlines),
           !local.isEmpty {
            return local
        }
        guard let raw = me?.herName?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else {
            return fallback
        }
        if activeCharacterId == AimeuCharacterID.meu && raw == "小鲸" { return fallback }
        if activeCharacterId == AimeuCharacterID.xiaojing && raw == "meu" { return fallback }
        return raw
    }

    func setCharacterDisplayName(_ name: String, for characterId: String) {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, AimeuCharacterRegistry.isKnown(characterId) else { return }
        UserDefaults.standard.set(clean, forKey: Self.characterNameKey(accountId: resolvedAccountId, characterId: characterId))
        objectWillChange.send()
    }
    var userName: String { me?.userName ?? "" }

    /// Switch the active character. Only characters unlocked by a bound figure (or meu / read-only history) are allowed.
    @discardableResult
    func setActiveCharacter(_ characterId: String) -> Bool {
        guard unlockedCharacters.contains(characterId) else { return false }
        activeCharacterId = characterId
        UserDefaults.standard.set(characterId, forKey: Self.activeCharacterKey(for: resolvedAccountId))
        return true
    }

    /// Persist only whether this account last had the figure. The live list alone grants device access.
    private func applyDeviceList(_ confirmed: [DeviceDTO]) {
        let account = resolvedAccountId
        let defaults = UserDefaults.standard
        let key = "aimeu.lastBound.xiaojing.\(account)"
        let lastBound = defaults.object(forKey: key) as? Bool
        let previouslyBound = hasBoundXiaojingDevice || lastBound == true
        let sameBindings = devicesLoaded && !devices.isEmpty && Set(devices.map(\.deviceId)) == Set(confirmed.map(\.deviceId))
            && hasBoundXiaojingDevice == confirmed.contains { AimeuCharacterRegistry.resolvedCharacterId(for: $0) == AimeuCharacterID.xiaojing }
        devices = confirmed
        devicesLoaded = true
        let bound = hasBoundXiaojingDevice
        if account != "local", bound || previouslyBound || lastBound != nil {
            hasXiaojingHistory = true
            defaults.set(bound, forKey: key)
            if previouslyBound && !bound {
                defaults.set(AimeuCharacterID.meu, forKey: Self.activeCharacterKey(for: account))
            }
        }
        // A charge refresh must not reopen device channels or clear the current chat.
        if !sameBindings { resolveActiveCharacterAfterDevices() }
    }

    private func resolveActiveCharacterAfterDevices() {
        let accountKey = Self.activeCharacterKey(for: resolvedAccountId)
        let saved = UserDefaults.standard.string(forKey: accountKey)
            ?? UserDefaults.standard.string(forKey: Self.legacyActiveCharacterKey)
        let resolved = AimeuCharacterRegistry.resolveInitialCharacter(
            savedCharacterId: saved,
            devices: devices,
            hasLegacyXiaojingHistory: hasXiaojingHistory
        )
        activeCharacterId = resolved
        UserDefaults.standard.set(resolved, forKey: accountKey)
        let savedFig = UserDefaults.standard.string(forKey: Self.activeFigureKey(for: resolvedAccountId))
        if let savedFig, devices.contains(where: { $0.deviceId == savedFig }) {
            activeFigureId = savedFig
        } else {
            activeFigureId = devices.first(where: { $0.online == true })?.deviceId ?? devices.first?.deviceId
        }
    }

    /// 三项必选同意是否齐全（契约 §3.3：terms / privacy / sensitive）。
    var needsConsent: Bool {
        ["terms", "privacy", "sensitive"].contains { consents[$0]?.granted != true }
    }

    // MARK: - 生命周期

    func bootstrap() async {
        guard phase == .loading else { return }
        guard refreshToken != nil else { phase = .signedOut; return }
        do {
            _ = try await refreshTokens()
            try await loadMe()
        } catch {
            clearSession()
            phase = .signedOut
        }
    }

    func signOut() async {
        await api.logout(accessToken)
        clearSession()
        AimeuLocalPreferences.clearActiveAccountScope()
        AimeuBYOKKeychain.shared.resetActiveScope()
        me = nil
        usage = nil
        consents = [:]
        deviceRequest = nil
        devices = []
        devicesLoaded = false
        pairingCode = nil
        stickersVersion = nil
        stickers = []
        activeFigureId = nil
        hasXiaojingHistory = false
        activeCharacterId = AimeuCharacterID.meu
        phase = .signedOut
    }

    func loadMe() async throws {
        let sheet = try await authorized { try await api.me(token: $0, characterId: activeCharacterId) }
        if me != nil, me?.accountId != sheet.accountId {
            deviceRequest = nil
            devices = []
            devicesLoaded = false
            pairingCode = nil
            stickersVersion = nil
            stickers = []
            activeFigureId = nil
            hasXiaojingHistory = false
            activeCharacterId = AimeuCharacterID.meu
        }
        me = sheet
        let scope = resolvedAccountId
        AimeuLocalPreferences.setActiveAccount(scope)
        AimeuBYOKKeychain.shared.setActiveAccount(scope)
        usage = sheet.usage
        await loadConsents()
        await loadDevices()
        await loadStickers()
        let incomplete = sheet.needsAge || sheet.needsProfile || needsConsent
        phase = incomplete ? .onboarding : .ready
    }

    func loadConsents() async {
        consents = (try? await authorized { try await api.consents(token: $0) }) ?? [:]
    }

    func loadDevices(passive: Bool = false) async {
        let account = resolvedAccountId
        // Opening the battery panel must not supersede binding or unbinding receipts.
        guard account != "local", !passive || deviceRequest == nil else { return }
        let request = UUID()
        deviceRequest = request
        defer { if deviceRequest == request { deviceRequest = nil } }
        do {
            let confirmed = try await authorized { token in
                guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
                return try await self.api.devices(token: token)
            }
            guard account == resolvedAccountId, deviceRequest == request else { return }
            applyDeviceList(confirmed)
        } catch {
            guard account == resolvedAccountId, deviceRequest == request else { return }
            // A transport error or malformed list cannot revoke access or trigger a role change.
            if !devicesLoaded { devicesLoaded = true }
        }
    }

    /// Only a confirmed disappearance from the same account's list can complete unbinding.
    func unbindDevice(deviceId: String) async throws {
        let account = resolvedAccountId
        guard account != "local", devices.contains(where: { $0.deviceId == deviceId }) else {
            throw AccountAPIError.server(code: "device_not_found")
        }
        try await authorized { token in
            guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
            try await self.api.deleteDevice(token: token, deviceId: deviceId)
        }
        guard account == resolvedAccountId else { throw AccountAPIError.unauthorized }
        let request = UUID()
        deviceRequest = request
        defer { if deviceRequest == request { deviceRequest = nil } }
        let refreshed = try await authorized { token in
            guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
            return try await self.api.devices(token: token)
        }
        guard account == resolvedAccountId, deviceRequest == request,
              !refreshed.contains(where: { $0.deviceId == deviceId }) else {
            throw AccountAPIError.server(code: "device_unconfirmed")
        }
        applyDeviceList(refreshed)
    }

    // MARK: - 登录

    func checkInvite(_ code: String) async -> Bool {
        do { return try await api.checkInvite(code: code) }
        catch { lastError = msg(error); return false }
    }

    func sendCode(email: String) async -> Bool {
        busy = true; defer { busy = false }
        do { _ = try await api.sendOTP(email: email); lastError = nil; return true }
        catch { lastError = msg(error); return false }
    }

    func verify(email: String, code: String, invite: String?) async -> Bool {
        busy = true; defer { busy = false }
        do {
            let tokens = try await api.verifyOTP(email: email, code: code, invite: invite)
            persist(tokens)
            try await loadMe()
            return true
        } catch {
            lastError = msg(error)
            return false
        }
    }

    // MARK: - Onboarding

    func consentMetadata() async throws -> ConsentMetadata {
        try await api.consentMetadata()
    }

    /// Retry only missing receipts. Never reuse one document's digest for another.
    func submitConsents(_ snapshot: ConsentMetadata) async -> Bool {
        let account = resolvedAccountId
        return await perform {
            guard self.phase == .onboarding, self.me != nil, account != "local" else {
                throw AccountAPIError.unauthorized
            }
            let previous = try await self.authorized { try await self.api.consents(token: $0) }
            for (kind, document) in snapshot.missing(in: previous) {
                try await self.authorized { token in
                    guard self.resolvedAccountId == account else { throw AccountAPIError.unauthorized }
                    try await self.api.submitConsent(token: token, kind: kind, document: document)
                }
            }
            let confirmed = try await self.authorized { try await self.api.consents(token: $0) }
            guard self.resolvedAccountId == account, self.phase == .onboarding else {
                throw AccountAPIError.unauthorized
            }
            guard snapshot.missing(in: confirmed).isEmpty else {
                throw AccountAPIError.server(code: "consent_unconfirmed")
            }
            self.consents = confirmed
        }
    }

    func submitAge(_ band: String) async -> Bool {
        await perform {
            try await self.authorized { token in
                try await self.api.setAgeBand(token: token, band: band)
            }
            if let sheet = self.me {
                self.me = sheet // 重新拉一次以拿到最新 age_band
            }
            try await self.loadMe()
        }
    }

    func submitProfile(userName: String, herName: String, characterId: String = AimeuCharacterID.meu) async -> Bool {
        let cid = characterId.trimmingCharacters(in: .whitespacesAndNewlines)
        let targetChar = cid.isEmpty ? AimeuCharacterID.meu : cid
        return await perform {
            let sheet = try await self.authorized { token in
                try await self.api.patchMe(token: token, userName: userName, herName: herName, characterId: targetChar)
            }
            self.setCharacterDisplayName(herName, for: targetChar)
            self.me = sheet
            if !self.needsConsent, !sheet.needsAge, !sheet.needsProfile { self.phase = .ready }
        }
    }

    func finishOnboarding() async {
        guard !needsConsent else { return }
        if let sheet = me, sheet.needsAge || sheet.needsProfile { return }
        phase = .ready
        await refreshUsage()
    }

    // MARK: - 数据

    func refreshUsage() async {
        guard phase == .ready else { return }
        usage = try? await authorized { try await api.usage(token: $0) }
    }

    func roleDiary(account: String, character: String, day: String?) async throws -> RoleDiaryDay {
        let result = try await authorized { token in
            guard self.phase == .ready, self.resolvedAccountId == account, self.activeCharacterId == character,
                  day.map(RoleDiaryDay.validDay) ?? true else { throw AccountAPIError.unauthorized }
            return try await self.api.roleDiary(token: token, characterId: character, day: day)
        }
        guard phase == .ready, resolvedAccountId == account, activeCharacterId == character,
              result.account_id == account, result.character_id == character,
              RoleDiaryDay.validDay(result.day), day == nil || day == result.day,
              result.revision >= 0, (0...result.revision).contains(result.read_revision),
              result.pages.count <= 3, result.pages.isEmpty == (result.revision == 0) else {
            throw AccountAPIError.server(code: "diary_invalid")
        }
        return result
    }

    func markRoleDiaryRead(account: String, character: String, day: String, revision: Int) async throws {
        try await authorized { token in
            guard self.phase == .ready, self.resolvedAccountId == account, self.activeCharacterId == character,
                  RoleDiaryDay.validDay(day), revision > 0 else { throw AccountAPIError.unauthorized }
            try await self.api.markRoleDiaryRead(token: token, characterId: character, day: day, revision: revision)
        }
    }

    func loadHistory(cursor: String?, limit: Int = 50, direction: String = "backward") async throws -> HistoryPage {
        let active = activeCharacterId
        let account = resolvedAccountId
        let page = try await authorized {
            try await api.history(token: $0, cursor: cursor, limit: limit, characterId: active, direction: direction)
        }
        let turns = (page.turns ?? []).filter { turn in
            if let cid = turn.characterId { return cid == active }
            // Legacy turns predate character_id and belong to Xiaojing only — never to meu.
            return active == AimeuCharacterID.xiaojing
        }
        guard resolvedAccountId == account, activeCharacterId == active else { throw AccountAPIError.unauthorized }
        if active == AimeuCharacterID.xiaojing && !turns.isEmpty && !hasXiaojingHistory {
            hasXiaojingHistory = true
        }
        return HistoryPage(turns: turns, nextCursor: page.nextCursor)
    }

    /// Remote keyword/date search aligned to OpenAPI v2.3.0 (`+08:00` day boundary on server).
    func searchHistory(query: String?,
                       day: String?,
                       from: Double? = nil,
                       to: Double? = nil,
                       direction: String = "backward",
                       cursor: String? = nil,
                       limit: Int = 50) async throws -> HistoryPage {
        let active = activeCharacterId
        let account = resolvedAccountId
        let qClean = (query ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let dClean = (day ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let page = try await authorized { token in
            try await api.history(token: token,
                                  cursor: cursor,
                                  limit: limit,
                                  characterId: active,
                                  direction: direction,
                                  query: qClean.isEmpty ? nil : qClean,
                                  from: from,
                                  to: to,
                                  day: dClean.isEmpty ? nil : dClean)
        }
        guard resolvedAccountId == account, activeCharacterId == active else { throw AccountAPIError.unauthorized }
        let filtered = (page.turns ?? []).filter { turn in
            (turn.characterId == nil) ? (active == AimeuCharacterID.xiaojing) : (turn.characterId == active)
        }
        return HistoryPage(turns: filtered, nextCursor: page.nextCursor)
    }

    /// Conversation turn. `characterId` is REQUIRED — callers must pass `activeCharacterId`
    /// (or an explicit character) so no request can silently fall back to a default character.
    func talk(text: String, idem: String = UUID().uuidString,
              characterId: String,
              providerKey: String? = nil,
              baseUrl: String? = nil,
              apiFormat: String? = nil,
              model: String? = nil,
              replyToId: String? = nil,
              stickerId: String? = nil) async throws -> TalkReply {
        if characterId == AimeuCharacterID.xiaojing && !hasBoundXiaojingDevice {
            throw AccountAPIError.http(status: 403, code: "figure_unbound")
        }
        let account = resolvedAccountId
        let reply = try await authorized { token in
            guard account == self.resolvedAccountId, characterId == self.activeCharacterId else {
                throw AccountAPIError.server(code: "request_superseded")
            }
            return try await self.api.talk(token: token,
                               text: text,
                               idem: idem,
                               characterId: characterId,
                               providerKey: providerKey,
                               baseUrl: baseUrl,
                               apiFormat: apiFormat,
                               model: model,
                               replyToId: replyToId,
                               stickerId: stickerId)
        }
        if account == resolvedAccountId, let latest = reply.usage { usage = latest }   // talk 响应自带最新 usage
        return reply
    }

    /// Shared authorized entry point with single-flight 401 token refresh for session bridges.
    func authorizedRequest<T>(_ body: (String) async throws -> T) async throws -> T {
        try await authorized(body)
    }

    // MARK: - 内部

    private func perform(_ body: () async throws -> Void) async -> Bool {
        busy = true; defer { busy = false }
        do { try await body(); lastError = nil; return true }
        catch { lastError = msg(error); return false }
    }

    private func authorized<T>(_ body: (String) async throws -> T) async throws -> T {
        guard let token = accessToken else { throw AccountAPIError.unauthorized }
        do {
            return try await body(token)
        } catch AccountAPIError.unauthorized {
            _ = try await refreshTokens()
            guard let refreshed = accessToken else { throw AccountAPIError.unauthorized }
            return try await body(refreshed)
        }
    }

    @discardableResult
    private func refreshTokens() async throws -> AuthTokenResponse {
        guard let rt = refreshToken, !rt.isEmpty else { throw AccountAPIError.unauthorized }
        let tokens = try await refresher.refresh { [api] in try await api.refresh(rt) }
        persist(tokens)
        return tokens
    }

    private func persist(_ tokens: AuthTokenResponse) {
        accessToken = tokens.accessToken
        refreshToken = tokens.refreshToken
        keychain.save(access: tokens.accessToken, refresh: tokens.refreshToken)
    }

    private func clearSession() {
        accessToken = nil
        refreshToken = nil
        keychain.clear()
    }

    private func msg(_ error: Error) -> String {
        (error as? AccountAPIError)?.userFacing ?? "操作失败，请重试"
    }
}
