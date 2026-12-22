import Foundation

// MARK: - 模型（严格对齐 AGY-INTERFACE-CONTRACT-2026-12-05）

struct AuthTokenResponse: Decodable {
    let accessToken: String
    let refreshToken: String
    let expiresIn: Int?
    let accountId: String?
    let newAccount: Bool?

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case refreshToken = "refresh_token"
        case expiresIn = "expires_in"
        case accountId = "account_id"
        case newAccount = "new_account"
    }
}

struct AccountUsage: Decodable {
    let plan: String?
    let day: String?
    let turns: Int?
    let usedCny: Double?
    let dailyCny: Double?
    let leftRatio: Double?
    let grade: String?
    let monthUsedCny: Double?
    let monthlyCny: Double?

    enum CodingKeys: String, CodingKey {
        case plan, day, turns, grade
        case usedCny = "used_cny"
        case dailyCny = "daily_cny"
        case leftRatio = "left_ratio"
        case monthUsedCny = "month_used_cny"
        case monthlyCny = "monthly_cny"
    }

    /// BYOK 启用时前端展示满格（契约 §3.6），由调用方决定是否覆盖。
    var ratioClamped: Double { min(max(leftRatio ?? 0, 0), 1) }
}

struct AccountMe: Decodable {
    let accountId: String?
    let scope: String?
    let state: String?
    let ageBand: String?
    let herName: String?
    let userName: String?
    let usage: AccountUsage?
    let deleteAfter: Double?

    enum CodingKeys: String, CodingKey {
        case accountId = "account_id"
        case scope, state
        case ageBand = "age_band"
        case herName = "her_name"
        case userName = "user_name"
        case usage
        case deleteAfter = "delete_after"
    }

    var needsAge: Bool { (ageBand ?? "").isEmpty }
    var needsProfile: Bool { (userName ?? "").isEmpty }
    var isDeleting: Bool { state == "deleting" }
}

struct ConsentItem: Decodable {
    let version: String?
    let granted: Bool?
    let at: Double?
}

/// Only the three current documents can be signed. Ignore any legacy hash allowlist.
struct ConsentMetadata: Decodable, Equatable {
    struct Document: Decodable, Equatable {
        let version: String
        let textSHA: String
        let text: String?

        enum CodingKeys: String, CodingKey { case version, textSHA = "text_sha", text }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            version = try c.decode(String.self, forKey: .version)
            textSHA = try c.decode(String.self, forKey: .textSHA)
            text = try c.decodeIfPresent(String.self, forKey: .text)
            guard !version.isEmpty, version == version.trimmingCharacters(in: .whitespacesAndNewlines),
                  textSHA.utf8.count == 64,
                  textSHA.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }) else {
                throw AccountAPIError.server(code: "consent_meta_unavailable")
            }
        }
    }

    let terms, privacy, sensitive: Document
    var required: [(ConsentKind, Document)] {
        [(.terms, terms), (.privacy, privacy), (.sensitive, sensitive)]
    }

    func missing(in receipts: [String: ConsentItem]) -> [(ConsentKind, Document)] {
        required.filter { kind, document in
            let receipt = receipts[kind.rawValue]
            return receipt?.granted != true || receipt?.version != document.version
        }
    }

    enum CodingKeys: String, CodingKey { case documents, consents, terms, privacy, sensitive }
    init(from decoder: Decoder) throws {
        let root = try decoder.container(keyedBy: CodingKeys.self)
        let c: KeyedDecodingContainer<CodingKeys>
        if root.contains(.documents) {
            c = try root.nestedContainer(keyedBy: CodingKeys.self, forKey: .documents)
        } else if root.contains(.consents) {
            c = try root.nestedContainer(keyedBy: CodingKeys.self, forKey: .consents)
        } else {
            c = root
        }
        terms = try c.decode(Document.self, forKey: .terms)
        privacy = try c.decode(Document.self, forKey: .privacy)
        sensitive = try c.decode(Document.self, forKey: .sensitive)
    }
}

/// D7 has only a role-diary GET and an acknowledgement. Personal notes have no wire model.
struct RoleDiaryDay: Decodable {
    struct Page: Decodable {
        let id: String?
        let slot: String
        let text: String
        let at: Int?
        let source: String?

        var webValue: [String: Any] {
            var dict: [String: Any] = ["slot": slot, "text": text]
            if let id { dict["id"] = id }
            if let at { dict["at"] = at }
            if let source { dict["source"] = source }
            return dict
        }
    }
    let account_id: String
    let character_id: String
    let day: String
    let revision: Int
    let read_revision: Int
    let pages: [Page]

    static func validDay(_ day: String) -> Bool {
        guard day.utf8.count == 10, day.range(of: #"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"#, options: .regularExpression) != nil else { return false }
        let parts = day.split(separator: "-").compactMap { Int($0) }
        return parts.count == 3 && DateComponents(year: parts[0], month: parts[1], day: parts[2])
            .isValidDate(in: Calendar(identifier: .gregorian))
    }

    var webValue: [String: Any] {
        ["account_id": account_id, "character_id": character_id, "day": day,
         "revision": revision, "read_revision": read_revision,
         "pages": pages.map(\.webValue)]
    }
}

struct ConsentsResponse: Decodable { let consents: [String: ConsentItem]? }

struct DeviceDTO: Decodable, Identifiable {
    let deviceId: String
    let kind: String?
    let name: String?
    let pairedAt: Double?
    let lastSeenAt: Double?
    // Forward-compatible fields requested from B-line (see AGY-TO-CODEX receipt §4.2).
    let characterId: String?
    let online: Bool?
    let serviceReady: Bool?
    let batteryPct: Double?
    let firmware: String?

    var id: String { deviceId }

    /// Prefer a fresh reading from this exact board, then its online account receipt.
    func batteryReading(liveDeviceID: String?, livePercent: Double?) -> Double? {
        if !deviceId.isEmpty, liveDeviceID == deviceId, let value = livePercent,
           value.isFinite, value >= 0, value <= 100 { return value }
        guard online == true, let value = batteryPct, value.isFinite,
              value >= 0, value <= 100 else { return nil }
        return value
    }

    enum CodingKeys: String, CodingKey {
        case deviceId = "device_id"
        case kind, name
        case pairedAt = "paired_at"
        case lastSeenAt = "last_seen_at"
        case characterId = "character_id"
        case online
        case serviceReady = "service_ready"
        case batteryPct = "battery_pct"
        case firmware
    }
}

struct DevicesResponse: Decodable { let devices: [DeviceDTO] }

struct PairingCodeResponse: Decodable {
    let code: String
    let expiresAt: Int

    enum CodingKeys: String, CodingKey {
        case code
        case expiresAt = "expires_at"
    }
}

struct StickerDTO: Decodable, Identifiable, Equatable {
    let stickerId: String
    let label: String
    let category: String
    let assetPath: String
    let enabled: Bool
    let updatedAt: Int

    var id: String { stickerId }

    var webValue: [String: Any] {
        [
            "sticker_id": stickerId,
            "label": label,
            "category": category,
            "asset_path": assetPath,
            "enabled": enabled,
            "updated_at": updatedAt,
        ]
    }

    enum CodingKeys: String, CodingKey {
        case stickerId = "sticker_id"
        case label, category
        case assetPath = "asset_path"
        case enabled
        case updatedAt = "updated_at"
    }
}

struct StickersResponse: Decodable {
    let version: String
    let stickers: [StickerDTO]
}

struct TalkReply: Decodable {
    let turnId: String
    let replyText: String
    let at: Double?
    let source: String?
    let characterId: String?
    let assistantStickerId: String?
    let usage: AccountUsage?
    let byok: Bool?
    let twoHourDue: Bool?
    let sessionStartLabel: Bool?
    let dependencyHint: Bool?

    enum CodingKeys: String, CodingKey {
        case turnId = "turn_id"
        case replyText = "reply_text"
        case at, source
        case characterId = "character_id"
        case assistantStickerId = "assistant_sticker_id"
        case usage, byok
        case twoHourDue = "two_hour_due"
        case sessionStartLabel = "session_start_label"
        case dependencyHint = "dependency_hint"
    }
}

/// 一条记录 = 一个完整回合（不是拆行的 role/text）
struct TurnDTO: Decodable, Identifiable {
    let turnId: String
    let at: Double
    let userText: String
    let assistantText: String
    let status: String?
    let source: String?      // app_text | board_voice
    let byok: Bool?
    let characterId: String?
    let msgType: String?
    let replyToId: String?
    let stickerId: String?
    let assistantStickerId: String?
    let hasUserAudio: Bool?
    let hasAssistantAudio: Bool?

    var id: String { turnId }
    var hasUserAudioFlag: Bool { hasUserAudio ?? false }
    var hasAssistantAudioFlag: Bool { hasAssistantAudio ?? false }

    enum CodingKeys: String, CodingKey {
        case turnId = "turn_id"
        case at
        case userText = "user_text"
        case assistantText = "assistant_text"
        case status, source, byok
        case characterId = "character_id"
        case msgType = "msg_type"
        case replyToId = "reply_to_id"
        case stickerId = "sticker_id"
        case assistantStickerId = "assistant_sticker_id"
        case hasUserAudio = "has_user_audio"
        case hasAssistantAudio = "has_assistant_audio"
    }
}

struct HistoryPage: Decodable {
    let turns: [TurnDTO]?
    let nextCursor: String?

    enum CodingKeys: String, CodingKey {
        case turns
        case nextCursor = "next_cursor"
    }
}

struct DataJob: Decodable, Identifiable {
    let id: String
    let kind: String?
    let state: String?
    let createdAt: Double?
    let doneAt: Double?
    let download: String?
    let characterId: String?
    let covers: String?
    let scope: String?

    enum CodingKeys: String, CodingKey {
        case id, kind, state
        case createdAt = "created_at"
        case doneAt = "done_at"
        case download
        case characterId = "character_id"
        case covers, scope
    }
}

struct DataJobsResponse: Decodable { let jobs: [DataJob]? }
struct JobAccepted: Decodable {
    let jobId: String?
    let characterId: String?
    let covers: String?
    let scope: String?

    enum CodingKeys: String, CodingKey {
        case jobId = "job_id"
        case characterId = "character_id"
        case covers, scope
    }
}
struct OkResponse: Decodable { let ok: Bool? }
struct DeleteAfterResponse: Decodable { let deleteAfter: Double?; enum CodingKeys: String, CodingKey { case deleteAfter = "delete_after" } }
struct InviteCheckResponse: Decodable { let valid: Bool? }
struct SentResponse: Decodable { let sent: Bool? }
struct BYOKCheck: Decodable { let ok: Bool?; let reason: String? }

struct AccountSettings: Decodable {
    let herName: String?
    let userName: String?
    let quietStart: Int?
    let quietEnd: Int?
    let proactive: [String: Bool]?
    let intimacyOpt: Bool?
    let webSearch: Bool?

    enum CodingKeys: String, CodingKey {
        case herName = "her_name"
        case userName = "user_name"
        case quietStart = "quiet_start"
        case quietEnd = "quiet_end"
        case proactive
        case intimacyOpt = "intimacy_opt"
        case webSearch = "web_search"
    }
}

enum ConsentKind: String {
    case terms, privacy, sensitive
    case adaptUse = "adapt_use"
    case evalUse = "eval_use"
    case trainUse = "train_use"
    case voiceprint, guardian
}

// MARK: - 端点封装（真值对齐版）

/// D1. Both the validation endpoint and chat use the same release policy.
/// Only a dedicated future build may carry additional provider routing information.
enum AimeuProviderPolicy {
    #if AIMEU_MULTI_PROVIDER
    static let customRouting = true
    #else
    static let customRouting = false
    #endif

    static func validKey(_ value: String) -> Bool {
        if customRouting { return value.count >= 6 }
        return value.range(of: #"^sk-[A-Za-z0-9]{20,100}$"#, options: .regularExpression) != nil
            && !value.contains(where: { $0.isWhitespace })
    }

    static func headers(key: String?, baseUrl: String?, apiFormat: String?, model: String?) throws -> [String: String] {
        guard let key, !key.isEmpty else { return [:] }
        guard validKey(key) else { throw AccountAPIError.server(code: "bad_provider_key") }
        var headers = ["X-Provider-Key": key]
        #if AIMEU_MULTI_PROVIDER
        if let baseUrl, !baseUrl.isEmpty { headers["X-Provider-Base-URL"] = baseUrl }
        if let apiFormat, !apiFormat.isEmpty { headers["X-Provider-Format"] = apiFormat }
        if let model, !model.isEmpty { headers["X-Provider-Model"] = model }
        #endif
        return headers
    }
}

struct AccountAPI {
    let transport: AccountTransport

    /// 默认角色：meu（meu-first）；小鲸只在绑定对应手办后解锁，具体角色由调用方显式传入。
    static let defaultCharacterId = AimeuCharacterRegistry.defaultCharacterId

    init(transport: AccountTransport = .shared) { self.transport = transport }

    // MARK: 认证

    func checkInvite(code: String) async throws -> Bool {
        let r: InviteCheckResponse = try await transport.post("/api/v1/auth/invite/check",
                                                              body: ["code": code], as: InviteCheckResponse.self)
        return r.valid ?? false
    }

    func sendOTP(email: String) async throws -> Bool {
        let r: SentResponse = try await transport.post("/api/v1/auth/otp/send",
                                                       body: ["email": email], as: SentResponse.self)
        return r.sent ?? true
    }

    func verifyOTP(email: String, code: String, invite: String?) async throws -> AuthTokenResponse {
        var body: [String: String] = ["email": email, "code": code, "client": "ios"]
        if let invite, !invite.isEmpty { body["invite"] = invite }
        return try await transport.post("/api/v1/auth/otp/verify", body: body, as: AuthTokenResponse.self)
    }

    func refresh(_ refreshToken: String) async throws -> AuthTokenResponse {
        try await transport.post("/api/v1/auth/refresh",
                                 body: ["refresh_token": refreshToken], as: AuthTokenResponse.self)
    }

    func logout(_ token: String?) async {
        let _: OkResponse? = try? await transport.post("/api/v1/auth/logout", token: token, as: OkResponse.self)
    }

    // MARK: 账号

    func me(token: String, characterId: String? = nil) async throws -> AccountMe {
        let cid = (characterId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let q: [String: String] = cid.isEmpty ? [:] : ["character_id": cid]
        return try await transport.get("/api/v1/me", query: q, token: token, as: AccountMe.self)
    }

    func patchMe(token: String, userName: String?, herName: String?, characterId: String? = nil) async throws -> AccountMe {
        var body: [String: String] = [:]
        if let userName { body["user_name"] = userName }
        if let herName {
            let cid = (characterId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !cid.isEmpty else {
                throw AccountAPIError.server(code: "missing_character_id")
            }
            body["her_name"] = herName
            body["character_id"] = cid
        }
        return try await transport.patch("/api/v1/me", body: body, token: token, as: AccountMe.self)
    }

    func devices(token: String) async throws -> [DeviceDTO] {
        let r: DevicesResponse = try await transport.get("/api/v1/devices", token: token, as: DevicesResponse.self)
        return r.devices
    }

    func startPairing(token: String) async throws -> PairingCodeResponse {
        try await transport.post("/api/v1/devices/pairing", body: EmptyBody(), token: token, as: PairingCodeResponse.self)
    }

    func renameDevice(token: String, deviceId: String, name: String) async throws -> [DeviceDTO] {
        let cleanId = deviceId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanId.isEmpty, !cleanId.contains("/"),
              let encoded = cleanId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else {
            throw AccountAPIError.invalidURL
        }
        let cleanName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard (1...10).contains(cleanName.count) else {
            throw AccountAPIError.server(code: "bad_name")
        }
        let r: DevicesResponse = try await transport.patch("/api/v1/devices/\(encoded)",
                                                           body: ["name": cleanName],
                                                           token: token,
                                                           as: DevicesResponse.self)
        return r.devices
    }

    func stickers(token: String) async throws -> StickersResponse {
        try await transport.get("/api/v1/stickers", token: token, as: StickersResponse.self)
    }

    func deleteDevice(token: String, deviceId: String) async throws {
        let clean = deviceId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, !clean.contains("/"),
              let encoded = clean.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else {
            throw AccountAPIError.invalidURL
        }
        try await transport.deleteNoContent("/api/v1/devices/\(encoded)", token: token)
    }

    func usage(token: String) async throws -> AccountUsage {
        try await transport.get("/api/v1/me/usage", token: token, as: AccountUsage.self)
    }

    func setAgeBand(token: String, band: String) async throws {
        try await transport.postNoContent("/api/v1/me/age", body: ["band": band], token: token)
    }

    // MARK: 同意（一次一项）

    func consents(token: String) async throws -> [String: ConsentItem] {
        let r: ConsentsResponse = try await transport.get("/api/v1/consents", token: token, as: ConsentsResponse.self)
        return r.consents ?? [:]
    }

    func consentMetadata() async throws -> ConsentMetadata {
        try await transport.get("/api/v1/auth/consent-meta", as: ConsentMetadata.self)
    }

    func submitConsent(token: String, kind: ConsentKind, document: ConsentMetadata.Document) async throws {
        struct Body: Encodable {
            let kind: String, version: String, text_sha: String, granted: Bool, client: String
        }
        let body = Body(kind: kind.rawValue, version: document.version,
                        text_sha: document.textSHA, granted: true, client: "ios")
        try await transport.postNoContent("/api/v1/consents", body: body, token: token)
    }

    // MARK: 设置

    func settings(token: String, characterId: String? = nil) async throws -> AccountSettings {
        let cid = (characterId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let q: [String: String] = cid.isEmpty ? [:] : ["character_id": cid]
        return try await transport.get("/api/v1/settings", query: q, token: token, as: AccountSettings.self)
    }

    // MARK: 对话

    func talk(token: String, text: String, idem: String,
              characterId: String,
              providerKey: String? = nil,
              baseUrl: String? = nil,
              apiFormat: String? = nil,
              model: String? = nil,
              replyToId: String? = nil,
              stickerId: String? = nil) async throws -> TalkReply {
        let body: [String: String] = ["text": text, "idem": idem, "character_id": characterId]
        let headers = try AimeuProviderPolicy.headers(key: providerKey, baseUrl: baseUrl, apiFormat: apiFormat, model: model)
        let replyClean = (replyToId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let stickerClean = (stickerId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !replyClean.isEmpty || !stickerClean.isEmpty {
            var extended = body
            if !replyClean.isEmpty { extended["reply_to_id"] = replyClean }
            if !stickerClean.isEmpty { extended["sticker_id"] = stickerClean }
            return try await transport.post("/api/v1/talk", body: extended, token: token,
                                            extraHeaders: headers, as: TalkReply.self)
        }
        return try await transport.post("/api/v1/talk", body: body, token: token,
                                        extraHeaders: headers, as: TalkReply.self)
    }

    func byokCheck(token: String,
                   providerKey: String,
                   baseUrl: String? = nil,
                   apiFormat: String? = nil,
                   model: String? = nil) async throws -> BYOKCheck {
        let headers = try AimeuProviderPolicy.headers(key: providerKey, baseUrl: baseUrl, apiFormat: apiFormat, model: model)
        return try await transport.post("/api/v1/byok/check", body: EmptyBody(), token: token,
                                        extraHeaders: headers, as: BYOKCheck.self)
    }

    // MARK: 角色日记

    func roleDiary(token: String, characterId: String, day: String?) async throws -> RoleDiaryDay {
        var q = ["character_id": characterId]
        if let day { q["day"] = day } // Omit to ask for the authoritative +08:00 05:00 business day.
        return try await transport.get("/api/v1/diary", query: q, token: token, as: RoleDiaryDay.self)
    }

    func markRoleDiaryRead(token: String, characterId: String, day: String, revision: Int) async throws {
        struct Body: Encodable { let character_id: String, day: String, revision: Int }
        let result = try await transport.post("/api/v1/diary/read",
            body: Body(character_id: characterId, day: day, revision: revision),
            token: token, as: OkResponse.self)
        guard result.ok == true else { throw AccountAPIError.server(code: "diary_unconfirmed") }
    }

    // MARK: 记录

    func history(token: String,
                 cursor: String?,
                 limit: Int = 50,
                 characterId: String? = nil,
                 direction: String? = nil,
                 query: String? = nil,
                 from: Double? = nil,
                 to: Double? = nil,
                 day: String? = nil) async throws -> HistoryPage {
        var q: [String: String] = ["limit": String(min(max(limit, 1), 100))]
        if let cursor, !cursor.isEmpty { q["cursor"] = cursor }
        if let characterId, !characterId.isEmpty { q["character_id"] = characterId }
        if let direction, !direction.isEmpty {
            guard direction == "backward" || direction == "forward" else {
                throw AccountAPIError.server(code: "bad_order")
            }
            q["direction"] = direction
        }
        if let query {
            let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                guard trimmed.count <= 100 else { throw AccountAPIError.server(code: "bad_query") }
                q["q"] = trimmed
            }
        }
        let dayClean = (day ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let hasRange = (from != nil || to != nil)
        if !dayClean.isEmpty && hasRange {
            throw AccountAPIError.server(code: "bad_range")
        }
        if hasRange {
            guard let from, let to, from.isFinite, to.isFinite, from <= to else {
                throw AccountAPIError.server(code: "bad_range")
            }
            q["from"] = String(from)
            q["to"] = String(to)
        } else if !dayClean.isEmpty {
            guard RoleDiaryDay.validDay(dayClean) else {
                throw AccountAPIError.server(code: "bad_range")
            }
            q["day"] = dayClean
        }
        return try await transport.get("/api/v1/history", query: q, token: token, as: HistoryPage.self)
    }

    // MARK: 数据管理

    func requestExport(token: String) async throws -> String? {
        let r: JobAccepted = try await transport.post("/api/v1/data/export", body: EmptyBody(),
                                                      token: token, as: JobAccepted.self)
        return r.jobId
    }

    func dataJobs(token: String) async throws -> [DataJob] {
        let r: DataJobsResponse = try await transport.get("/api/v1/data/jobs", token: token, as: DataJobsResponse.self)
        return r.jobs ?? []
    }

    func deleteHistory(token: String, all: Bool, characterId: String? = nil, scope: String? = "app_phone") async throws -> String? {
        struct DeleteHistoryAllBody: Encodable {
            let all: Bool
            let character_id: String
            let scope: String
        }
        let cid = (characterId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let scp = (scope ?? "app_phone").trimmingCharacters(in: .whitespacesAndNewlines)
        guard all, !cid.isEmpty, scp == "app_phone" else {
            throw AccountAPIError.server(code: "delete_scope_unsupported")
        }
        let body = DeleteHistoryAllBody(all: true, character_id: cid, scope: scp)
        let r: JobAccepted = try await transport.post("/api/v1/history/delete", body: body,
                                                      token: token, as: JobAccepted.self)
        return r.jobId
    }

    func deleteHistory(token: String, from: Double, to: Double, characterId: String, scope: String = "app_phone") async throws -> String? {
        struct DeleteHistoryRangeBody: Encodable {
            let from: Double
            let to: Double
            let character_id: String
            let scope: String
        }
        let cid = characterId.trimmingCharacters(in: .whitespacesAndNewlines)
        let scp = scope.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cid.isEmpty, scp == "app_phone" else {
            throw AccountAPIError.server(code: "delete_scope_unsupported")
        }
        guard from.isFinite, to.isFinite, from <= to else {
            throw AccountAPIError.server(code: "bad_range")
        }
        let body = DeleteHistoryRangeBody(from: from, to: to, character_id: cid, scope: scp)
        let r: JobAccepted = try await transport.post("/api/v1/history/delete", body: body,
                                                      token: token, as: JobAccepted.self)
        return r.jobId
    }

    func confirmCode(token: String, purpose: String) async throws {
        let _: SentResponse = try await transport.post("/api/v1/confirm-code",
                                                       body: ["purpose": purpose], token: token, as: SentResponse.self)
    }

    func resetRelationship(token: String, code: String) async throws -> String? {
        let r: JobAccepted = try await transport.post("/api/v1/data/reset-relationship",
                                                      body: ["code": code], token: token, as: JobAccepted.self)
        return r.jobId
    }

    func requestAccountDelete(token: String, code: String) async throws -> Double? {
        let r: DeleteAfterResponse = try await transport.post("/api/v1/account/delete",
                                                              body: ["code": code], token: token, as: DeleteAfterResponse.self)
        return r.deleteAfter
    }

    func cancelAccountDelete(token: String) async throws {
        let _: OkResponse = try await transport.delete("/api/v1/account/delete", token: token, as: OkResponse.self)
    }

    /// 导出下载用绝对地址（相对路径来自 `/data/jobs.download`）。
    func exportURL(path: String) -> URL? {
        if let url = URL(string: path), url.scheme != nil { return url }
        return transport.baseURL.appendingPathComponent(path.hasPrefix("/") ? String(path.dropFirst()) : path)
    }
}
