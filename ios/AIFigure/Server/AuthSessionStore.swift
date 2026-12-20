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
    @Published private(set) var activeCharacterId: String
    @Published private(set) var hasXiaojingHistory = false
    @Published private(set) var busy = false
    @Published var lastError: String?

    private let api: AccountAPI
    private let keychain = KeychainStore.shared
    private let refresher = TokenRefresher()
    private var accessToken: String?
    private var refreshToken: String?

    /// Persisted active character (Aimeu v2 meu-first), scoped by account_id to prevent cross-account bleed.
    private static let legacyActiveCharacterKey = "aimeu.activeCharacterId"
    private static func activeCharacterKey(for accountId: String) -> String {
        "aimeu.activeCharacterId.\(accountId)"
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

    /// Active character's display name. Legacy accounts stored `her_name = "小鲸"` (or a custom
    /// name); never leak that onto meu. A custom name still wins for the active character.
    var herName: String {
        let fallback = AimeuCharacterRegistry.displayName(activeCharacterId)
        guard let raw = me?.herName?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else {
            return fallback
        }
        if activeCharacterId == AimeuCharacterID.meu && raw == "小鲸" { return fallback }
        if activeCharacterId == AimeuCharacterID.xiaojing && raw == "meu" { return fallback }
        return raw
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
        me = nil
        usage = nil
        consents = [:]
        devices = []
        hasXiaojingHistory = false
        activeCharacterId = AimeuCharacterID.meu
        phase = .signedOut
    }

    func loadMe() async throws {
        let sheet = try await authorized { try await api.me(token: $0) }
        me = sheet
        usage = sheet.usage
        await loadConsents()
        await loadDevices()
        let incomplete = sheet.needsAge || sheet.needsProfile || needsConsent
        phase = incomplete ? .onboarding : .ready
    }

    func loadConsents() async {
        consents = (try? await authorized { try await api.consents(token: $0) }) ?? [:]
    }

    func loadDevices() async {
        devices = (try? await authorized { try await api.devices(token: $0) }) ?? []
        resolveActiveCharacterAfterDevices()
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

    /// 三项必选逐项上报；可选项仅在用户开启时上报 `granted=true`（契约 §3.3 一次一项）。
    func submitConsents(adaptUse: Bool, evalUse: Bool, trainUse: Bool, textSHA: String) async -> Bool {
        await perform {
            for kind in [ConsentKind.terms, .privacy, .sensitive] {
                try await self.authorized { token in
                    try await self.api.submitConsent(token: token, kind: kind, textSHA: textSHA, granted: true)
                }
            }
            var optional: [(ConsentKind, Bool)] = [(.adaptUse, adaptUse), (.evalUse, evalUse), (.trainUse, trainUse)]
            optional = optional.filter { $0.1 }
            for (kind, granted) in optional {
                try await self.authorized { token in
                    try await self.api.submitConsent(token: token, kind: kind, textSHA: textSHA, granted: granted)
                }
            }
            await self.loadConsents()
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

    func submitProfile(userName: String, herName: String) async -> Bool {
        await perform {
            let sheet = try await self.authorized { token in
                try await self.api.patchMe(token: token, userName: userName, herName: herName)
            }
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

    func loadHistory(cursor: String?, limit: Int = 50) async throws -> HistoryPage {
        let active = activeCharacterId
        let page: HistoryPage
        do {
            page = try await authorized { try await api.history(token: $0, cursor: cursor, limit: limit, characterId: active) }
        } catch AccountAPIError.http(status: 400, code: _) {
            // Transitional: deployments that predate per-character history reject the extra query.
            // Recorded as a server gap; the response is still filtered client-side by character_id
            // below so two characters' memories can never be mixed in the UI.
            page = try await authorized { try await api.history(token: $0, cursor: cursor, limit: limit) }
        }
        let turns = (page.turns ?? []).filter { turn in
            if let cid = turn.characterId { return cid == active }
            // Legacy turns predate character_id and belong to Xiaojing only — never to meu.
            return active == AimeuCharacterID.xiaojing
        }
        if active == AimeuCharacterID.xiaojing && !turns.isEmpty && !hasXiaojingHistory {
            hasXiaojingHistory = true
        }
        return HistoryPage(turns: turns, nextCursor: page.nextCursor)
    }

    /// Conversation turn. `characterId` is REQUIRED — callers must pass `activeCharacterId`
    /// (or an explicit character) so no request can silently fall back to a default character.
    func talk(text: String, idem: String = UUID().uuidString,
              characterId: String,
              providerKey: String? = nil) async throws -> TalkReply {
        if characterId == AimeuCharacterID.xiaojing && !hasBoundXiaojingDevice {
            throw AccountAPIError.http(status: 403, code: "figure_unbound")
        }
        let reply = try await authorized { token in
            try await api.talk(token: token, text: text, idem: idem,
                               characterId: characterId, providerKey: providerKey)
        }
        if let latest = reply.usage { usage = latest }   // talk 响应自带最新 usage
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
