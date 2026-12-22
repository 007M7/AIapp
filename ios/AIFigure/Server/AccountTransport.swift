import Foundation
import Security

/// 账号服务统一错误。服务端错误包统一为 `{"error": "<code>"}`（47 §0）。
enum AccountAPIError: Error, LocalizedError {
    case notConfigured
    case invalidURL
    case network(Error, detail: String? = nil)
    case unauthorized
    case http(status: Int, code: String?)
    case decoding(Error)
    case server(code: String)

    var code: String? {
        switch self {
        case .unauthorized: return "unauthorized"
        case .http(_, let c): return c
        case .server(let c): return c
        default: return nil
        }
    }

    var errorDescription: String? { userFacing }

    /// 前端直出中文，不依赖服务端英文文案。
    var userFacing: String {
        switch self {
        case .notConfigured: return "服务地址未配置"
        case .invalidURL: return "地址格式不正确"
        case .network(let err, let detail):
            return Self.userFacingNetwork(err, detail: detail)
        case .unauthorized: return "登录已过期，请重新登录"
        case .http(let s, let c):
            return Self.userFacingMessage(status: s, code: c)
        case .server(let c):
            return Self.userFacingMessage(status: nil, code: c)
        case .decoding: return "响应格式异常"
        }
    }

    /// 仅输出脱敏后的 URLError 数字码、底层 CFStream/NSUnderlying 纯数字码与锚定诊断状态，严禁包含 IP、域名或证书原文。
    private static func userFacingNetwork(_ error: Error, detail: String?) -> String {
        let nsErr = error as NSError
        var parts: [String] = []
        if let d = detail, !d.isEmpty { parts.append(d) }
        let underlying = nsErr.userInfo[NSUnderlyingErrorKey] as? NSError
        if let domain = (nsErr.userInfo["_kCFStreamErrorDomainKey"] as? NSNumber)?.intValue
            ?? (underlying?.userInfo["_kCFStreamErrorDomainKey"] as? NSNumber)?.intValue,
           let code = (nsErr.userInfo["_kCFStreamErrorCodeKey"] as? NSNumber)?.intValue
            ?? (underlying?.userInfo["_kCFStreamErrorCodeKey"] as? NSNumber)?.intValue {
            parts.append("cf=\(domain):\(code)")
        } else if let underlying {
            parts.append("ue=\(underlying.code)")
        }
        let suffix = parts.isEmpty ? "" : ", " + parts.joined(separator: ", ")
        guard nsErr.domain == NSURLErrorDomain else {
            return "网络连接失败，请稍后重试（\(nsErr.code)\(suffix)）"
        }
        switch nsErr.code {
        case NSURLErrorNotConnectedToInternet, NSURLErrorDataNotAllowed:
            return "网络连接失败，请检查网络或无线数据权限（URLError \(nsErr.code)\(suffix)）"
        case NSURLErrorTimedOut:
            return "网络连接超时，请稍后重试（URLError \(nsErr.code)\(suffix)）"
        case NSURLErrorCannotFindHost, NSURLErrorCannotConnectToHost, NSURLErrorNetworkConnectionLost:
            return "无法连接到服务器，请稍后重试（URLError \(nsErr.code)\(suffix)）"
        case NSURLErrorAppTransportSecurityRequiresSecureConnection:
            return "安全传输策略拦截了连接（URLError \(nsErr.code)\(suffix)）"
        case NSURLErrorServerCertificateUntrusted,
             NSURLErrorServerCertificateHasBadDate,
             NSURLErrorServerCertificateHasUnknownRoot,
             NSURLErrorServerCertificateNotYetValid:
            return "证书校验未通过（URLError \(nsErr.code)\(suffix)）"
        case NSURLErrorSecureConnectionFailed:
            return "安全连接握手失败（URLError \(nsErr.code)\(suffix)）"
        case NSURLErrorCancelled:
            return "连接校验被取消（URLError \(nsErr.code)\(suffix)）"
        default:
            return "网络连接失败，请稍后重试（URLError \(nsErr.code)\(suffix)）"
        }
    }

    private static func userFacingMessage(status: Int?, code c: String?) -> String {
        switch c {
        case "bad_code": return "验证码不正确或已失效"
        case "bad_email": return "请输入正确的邮箱地址"
        case "bad_refresh": return "登录已过期，请重新登录"
        case "invite_required": return "内测阶段需要有效的邀请码"
        case "email_retired": return "该邮箱已注销，暂不支持重新注册"
        case "account_unavailable", "account_restricted": return "账号当前受限，无法操作"
        case "request_superseded": return "当前设置已变化，请重试"
        case "consent_unconfirmed": return "协议确认尚未完成，请重试"
        case "consent_meta_unavailable": return "暂时无法获取最新条款，请稍后重试"
        case "consent_required": return "请先同意服务协议与隐私政策"
        case "adult_only": return "当前账号年龄段暂不支持开启该功能"
        case "age_locked": return "已登记的未成年年龄段暂不支持修改为成年"
        case "rate_limited": return "操作过于频繁，请稍后再试"
        case "quota_exceeded": return "今日对话额度已用完，明天再来或切换自带 API Key"
        case "bad_provider_key": return "请检查 DeepSeek Key 格式"
        case "byok_invalid": return "你的 API Key 无效或已失效"
        case "byok_insufficient": return "你的 API Key 余额不足"
        case "byok_rate_limited": return "你的 API Key 请求过于频繁"
        case "talk_in_progress": return "上一条还在回复中，请稍等"
        case "talk_unavailable": return "服务忙，请稍后重试"
        case "idem_conflict": return "该消息已发送过"
        case "bad_name": return "名字不可用，请换一个（1–10 字）"
        case "bad_setting": return "该设置项不支持修改"
        case "bad_query": return "查询参数不受支持，请更新后重试"
        case "bad_order": return "排序参数冲突，请重试"
        case "bad_day": return "日期格式不正确"
        case "bad_revision": return "日记版本参数不正确"
        case "bad_character": return "角色标识不正确"
        case "missing_character_id": return "缺少角色标识，请重试"
        case "bad_sticker": return "表情标识不可用"
        case "bad_reply": return "引用消息标识不正确"
        case "bad_text": return "请输入消息内容或选择表情"
        case "bad_provider": return "暂不支持该模型提供方"
        case "bad_limit", "bad_cursor", "bad_range": return "请求参数不正确"
        case "export_invalidated": return "导出文件已因遗忘、重置或全账号清除作废，请重新申请导出"
        case "export_unavailable": return "记忆库暂不可核验，请稍后重试"
        case "export_used", "export_expired": return "导出链接已失效，请重新申请"
        case "diary_unavailable": return "角色日记暂不可用，请稍后重试"
        case "deletion_pending": return "账号正在注销冷静期中，暂不可发起新对话"
        case "deletion_invalidated": return "历史清空已使该次操作失效，请重新发送"
        case "already_deleting": return "已在注销冷静期中"
        case "not_pending": return "当前没有待撤销的注销申请"
        case "figure_unbound": return "小鲸手办已解绑，历史记录保持只读；重新绑定后恢复聊天"
        case "device_unconfirmed": return "解绑尚未确认，请刷新手办列表"
        case "device_not_found": return "该手办已不在当前账号名下"
        case "delete_scope_unsupported": return "服务端暂未开启按角色清空手机记录，原记录已保留"
        default:
            if let s = status, s >= 500 { return "服务器开小差了（\(s)）" }
            if let c { return "操作失败（\(c)）" }
            return status.map { "操作失败（\($0)）" } ?? "操作失败"
        }
    }
}

/// 账号服务的底层 HTTP 客户端：证书锚点 + JSON 编解码 + 错误包解析。
/// 只信任内置 `caddy-root.crt`（并允许系统锚点）——不使用 NSAllowsArbitraryLoads。
final class AccountTransport: NSObject, URLSessionDelegate {

    static let shared = AccountTransport()

    /// 线上试用入口（IP + 自签证书，内测阶段；正式域名+证书后替换）。
    static let defaultBaseURL = URL(string: "https://101.43.20.177")!
    static let pinnedHost = "101.43.20.177"

    private let baseURLProvider: () -> URL
    private var anchorCertificates: [SecCertificate] = []
    private let diagnosticLock = NSLock()
    private var lastTrustDiagnostic: String?
    private lazy var session: URLSession = {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 30
        cfg.timeoutIntervalForResource = 60
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        cfg.httpAdditionalHeaders = ["Accept": "application/json"]
        return URLSession(configuration: cfg, delegate: self, delegateQueue: nil)
    }()

    init(baseURLProvider: @escaping () -> URL = {
        let raw = ServerConfig.shared.baseURL.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let parsed = URL(string: raw),
              let scheme = parsed.scheme?.lowercased(),
              let host = parsed.host,
              !host.isEmpty else {
            return AccountTransport.defaultBaseURL
        }
        #if DEBUG
        if scheme == "http" || scheme == "https" {
            return parsed
        }
        return AccountTransport.defaultBaseURL
        #else
        // Release 构建严格防旧 UserDefaults 脏串覆盖，仅允许 pinnedHost HTTPS。
        if scheme == "https", host == AccountTransport.pinnedHost {
            return parsed
        }
        return AccountTransport.defaultBaseURL
        #endif
    }) {
        self.baseURLProvider = baseURLProvider
        super.init()
        self.anchorCertificates = Self.loadAnchorCertificates()
    }

    // MARK: - 脱敏诊断

    private func setTrustDiagnostic(_ value: String?) {
        diagnosticLock.lock()
        lastTrustDiagnostic = value
        diagnosticLock.unlock()
    }

    private func currentTrustDiagnostic() -> String? {
        diagnosticLock.lock()
        let value = lastTrustDiagnostic
        diagnosticLock.unlock()
        return value
    }

    // MARK: - 证书

    private static func loadAnchorCertificates() -> [SecCertificate] {
        guard let url = Bundle.main.url(forResource: "caddy-root", withExtension: "crt"),
              let pem = try? String(contentsOf: url, encoding: .utf8) else { return [] }
        let b64 = pem
            .components(separatedBy: .newlines)
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty && !$0.hasPrefix("-----") }
            .joined()
        guard let der = Data(base64Encoded: b64, options: .ignoreUnknownCharacters) else { return [] }
        return [der].compactMap { SecCertificateCreateWithData(nil, $0 as CFData) }
    }

    func urlSession(_ session: URLSession,
                    didReceive challenge: URLAuthenticationChallenge,
                    completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust else {
            completionHandler(.performDefaultHandling, nil)
            return
        }
        guard challenge.protectionSpace.host == Self.pinnedHost else {
            setTrustDiagnostic("host_mismatch")
            completionHandler(.performDefaultHandling, nil)
            return
        }
        guard !anchorCertificates.isEmpty else {
            setTrustDiagnostic("anchors=0")
            completionHandler(.performDefaultHandling, nil)
            return
        }
        let policy = SecPolicyCreateSSL(true, Self.pinnedHost as CFString)
        SecTrustSetPolicies(trust, policy)
        SecTrustSetAnchorCertificates(trust, anchorCertificates as CFArray)
        SecTrustSetAnchorCertificatesOnly(trust, true)
        var error: CFError?
        if SecTrustEvaluateWithError(trust, &error) {
            setTrustDiagnostic("ok(chain=\(SecTrustGetCertificateCount(trust)))")
            completionHandler(.useCredential, URLCredential(trust: trust))
        } else {
            let osStatus = error.map { CFErrorGetCode($0) } ?? -1
            let chain = SecTrustGetCertificateCount(trust)
            setTrustDiagnostic("trust_err=\(osStatus),chain=\(chain),anchors=\(anchorCertificates.count)")
            completionHandler(.cancelAuthenticationChallenge, nil)
        }
    }

    // MARK: - 请求

    var baseURL: URL { baseURLProvider() }

    func get<T: Decodable>(_ path: String, query: [String: String] = [:], token: String? = nil, as: T.Type) async throws -> T {
        try await send(path, method: "GET", query: query, body: nil, token: token, extraHeaders: [:], as: T.self)
    }

    func post<T: Decodable>(_ path: String, body: Encodable? = nil, token: String? = nil,
                            extraHeaders: [String: String] = [:], as: T.Type) async throws -> T {
        try await send(path, method: "POST", query: [:], body: try Self.encode(body), token: token,
                       extraHeaders: extraHeaders, as: T.self)
    }

    func patch<T: Decodable>(_ path: String, body: Encodable? = nil, token: String? = nil, as: T.Type) async throws -> T {
        try await send(path, method: "PATCH", query: [:], body: try Self.encode(body), token: token,
                       extraHeaders: [:], as: T.self)
    }

    func delete<T: Decodable>(_ path: String, token: String? = nil, as: T.Type) async throws -> T {
        try await send(path, method: "DELETE", query: [:], body: nil, token: token, extraHeaders: [:], as: T.self)
    }

    @discardableResult
    func postNoContent(_ path: String, body: Encodable? = nil, token: String? = nil) async throws -> Data {
        try await sendRaw(path, method: "POST", query: [:], body: try Self.encode(body), token: token, extraHeaders: [:])
    }

    @discardableResult
    func deleteNoContent(_ path: String, token: String? = nil) async throws -> Data {
        try await sendRaw(path, method: "DELETE", query: [:], body: nil, token: token, extraHeaders: [:])
    }

    private func send<T: Decodable>(_ path: String, method: String, query: [String: String], body: Data?,
                                    token: String?, extraHeaders: [String: String], as: T.Type) async throws -> T {
        let data = try await sendRaw(path, method: method, query: query, body: body, token: token, extraHeaders: extraHeaders)
        if data.isEmpty, let empty = EmptyResponse() as? T { return empty }
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw AccountAPIError.decoding(error)
        }
    }

    private func sendRaw(_ path: String, method: String, query: [String: String], body: Data?,
                         token: String?, extraHeaders: [String: String]) async throws -> Data {
        let cleanPath = path.hasPrefix("/") ? String(path.dropFirst()) : path
        guard var comps = URLComponents(url: baseURLProvider().appendingPathComponent(cleanPath),
                                        resolvingAgainstBaseURL: false) else {
            throw AccountAPIError.invalidURL
        }
        if !query.isEmpty { comps.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) } }
        guard let url = comps.url else { throw AccountAPIError.invalidURL }

        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token, !token.isEmpty { req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        for (k, v) in extraHeaders { req.setValue(v, forHTTPHeaderField: k) }
        req.httpBody = body

        setTrustDiagnostic(nil)
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: req)
        } catch {
            throw AccountAPIError.network(error, detail: currentTrustDiagnostic())
        }
        guard let http = response as? HTTPURLResponse else { throw AccountAPIError.network(URLError(.badServerResponse), detail: currentTrustDiagnostic()) }

        if (200..<300).contains(http.statusCode) { return data }
        let code = (try? JSONDecoder().decode(ErrorEnvelope.self, from: data))?.error
        if http.statusCode == 401 {
            if let code, !code.isEmpty, code != "unauthorized", code != "bad_refresh" {
                throw AccountAPIError.http(status: 401, code: code)
            }
            throw AccountAPIError.unauthorized
        }

        throw AccountAPIError.http(status: http.statusCode, code: code)
    }

    private static func encode(_ body: Encodable?) throws -> Data? {
        guard let body else { return nil }
        do { return try JSONEncoder().encode(AnyEncodable(body)) }
        catch { throw AccountAPIError.decoding(error) }
    }
}

struct ErrorEnvelope: Decodable { let error: String }
struct EmptyResponse: Decodable {}
struct EmptyBody: Encodable {}

/// 让调用点可以传任意 Encodable。
struct AnyEncodable: Encodable {
    private let encodeImpl: (Encoder) throws -> Void
    init(_ wrapped: Encodable) { encodeImpl = { try wrapped.encode(to: $0) } }
    func encode(to encoder: Encoder) throws { try encodeImpl(encoder) }
}
