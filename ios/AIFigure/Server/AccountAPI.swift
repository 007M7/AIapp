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

    var id: String { deviceId }

    enum CodingKeys: String, CodingKey {
        case deviceId = "device_id"
        case kind, name
        case pairedAt = "paired_at"
        case lastSeenAt = "last_seen_at"
        case characterId = "character_id"
        case online
        case serviceReady = "service_ready"
        case batteryPct = "battery_pct"
    }
}

struct DevicesResponse: Decodable { let devices: [DeviceDTO]? }

struct TalkReply: Decodable {
    let turnId: String
    let replyText: String
    let at: Double?
    let source: String?
    let characterId: String?
    let usage: AccountUsage?
    let byok: Bool?

    enum CodingKeys: String, CodingKey {
        case turnId = "turn_id"
        case replyText = "reply_text"
        case at, source
        case characterId = "character_id"
        case usage, byok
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

    var id: String { turnId }

    enum CodingKeys: String, CodingKey {
        case turnId = "turn_id"
        case at
        case userText = "user_text"
        case assistantText = "assistant_text"
        case status, source, byok
        case characterId = "character_id"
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

    enum CodingKeys: String, CodingKey {
        case id, kind, state
        case createdAt = "created_at"
        case doneAt = "done_at"
        case download
    }
}

struct DataJobsResponse: Decodable { let jobs: [DataJob]? }
struct JobAccepted: Decodable { let jobId: String?; enum CodingKeys: String, CodingKey { case jobId = "job_id" } }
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

struct AccountAPI {
    let transport: AccountTransport

    /// 默认角色：meu（meu-first）；小鲸只在绑定对应手办后解锁，具体角色由调用方显式传入。
    static let defaultCharacterId = AimeuCharacterRegistry.defaultCharacterId
    static let consentVersion = "2026-12-05"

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

    func me(token: String) async throws -> AccountMe {
        try await transport.get("/api/v1/me", token: token, as: AccountMe.self)
    }

    func patchMe(token: String, userName: String?, herName: String?) async throws -> AccountMe {
        var body: [String: String] = [:]
        if let userName { body["user_name"] = userName }
        if let herName { body["her_name"] = herName }
        return try await transport.patch("/api/v1/me", body: body, token: token, as: AccountMe.self)
    }

    func devices(token: String) async throws -> [DeviceDTO] {
        let r: DevicesResponse = try await transport.get("/api/v1/devices", token: token, as: DevicesResponse.self)
        return r.devices ?? []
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

    func submitConsent(token: String, kind: ConsentKind, textSHA: String, granted: Bool) async throws {
        struct Body: Encodable {
            let kind: String, version: String, text_sha: String, granted: Bool, client: String
        }
        let body = Body(kind: kind.rawValue, version: Self.consentVersion,
                        text_sha: textSHA, granted: granted, client: "ios")
        try await transport.postNoContent("/api/v1/consents", body: body, token: token)
    }

    // MARK: 设置

    func settings(token: String) async throws -> AccountSettings {
        try await transport.get("/api/v1/settings", token: token, as: AccountSettings.self)
    }

    // MARK: 对话

    func talk(token: String, text: String, idem: String,
              characterId: String,
              providerKey: String? = nil) async throws -> TalkReply {
        let body: [String: String] = ["text": text, "idem": idem, "character_id": characterId]
        var headers: [String: String] = [:]
        if let providerKey, !providerKey.isEmpty { headers["X-Provider-Key"] = providerKey }  // D-284
        return try await transport.post("/api/v1/talk", body: body, token: token,
                                        extraHeaders: headers, as: TalkReply.self)
    }

    func byokCheck(token: String, providerKey: String) async throws -> BYOKCheck {
        try await transport.post("/api/v1/byok/check", body: EmptyBody(), token: token,
                                 extraHeaders: ["X-Provider-Key": providerKey], as: BYOKCheck.self)
    }

    // MARK: 记录

    func history(token: String, cursor: String?, limit: Int = 50, characterId: String? = nil) async throws -> HistoryPage {
        var q: [String: String] = ["limit": String(min(max(limit, 1), 100))]
        if let cursor, !cursor.isEmpty { q["cursor"] = cursor }
        if let characterId, !characterId.isEmpty { q["character_id"] = characterId }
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

    func deleteHistory(token: String, all: Bool, characterId: String? = nil) async throws -> String? {
        struct DeleteHistoryBody: Encodable {
            let all: Bool
            let character_id: String?
        }
        let cid = (characterId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let body = DeleteHistoryBody(all: all, character_id: cid.isEmpty ? nil : cid)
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
