import Foundation
import Security

// MARK: - Local Client Preferences (Never sends birthDate / hobby / location upstream)

enum AimeuLocalPreferences {
    private static let activeAccountKey = "aimeu.active.account.v1"
    private static let birthKey = "aimeu.local.birthdate.v1"
    private static let emailKey = "aimeu.local.email.v1"
    private static let webSearchKey = "aimeu.local.websearch.v1"

    static func activeAccountScope() -> String {
        let raw = (UserDefaults.standard.string(forKey: activeAccountKey) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return raw.isEmpty ? "local" : raw
    }

    static func setActiveAccount(_ accountId: String) {
        let clean = accountId.trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.isEmpty {
            UserDefaults.standard.removeObject(forKey: activeAccountKey)
        } else {
            UserDefaults.standard.set(clean, forKey: activeAccountKey)
        }
    }

    static func clearActiveAccountScope() {
        UserDefaults.standard.removeObject(forKey: activeAccountKey)
    }

    private static func scopedKey(_ base: String) -> String {
        "\(base).\(activeAccountScope())"
    }

    static var birthDate: String {
        get {
            let scoped = UserDefaults.standard.string(forKey: scopedKey(birthKey)) ?? ""
            if !scoped.isEmpty { return scoped }
            let legacy = UserDefaults.standard.string(forKey: birthKey) ?? ""
            return legacy.isEmpty ? "2000-01-01" : legacy
        }
        set { UserDefaults.standard.set(newValue, forKey: scopedKey(birthKey)) }
    }

    static var savedEmail: String {
        get { UserDefaults.standard.string(forKey: emailKey) ?? "" }
        set { UserDefaults.standard.set(newValue, forKey: emailKey) }
    }

    static var webSearchEnabled: Bool {
        get {
            let key = scopedKey(webSearchKey)
            if UserDefaults.standard.object(forKey: key) != nil {
                return UserDefaults.standard.bool(forKey: key)
            }
            if UserDefaults.standard.object(forKey: webSearchKey) == nil { return true }
            return UserDefaults.standard.bool(forKey: webSearchKey)
        }
        set { UserDefaults.standard.set(newValue, forKey: scopedKey(webSearchKey)) }
    }
}

// MARK: - BYOK Keychain Storage (Account-Scoped, kSecAttrAccessibleWhenUnlockedThisDeviceOnly)

struct AimeuBYOKConfig: Codable, Equatable {
    var baseUrl: String = ""
    var apiFormat: String = "openai-chat"
    var models: [String] = []
    var activeModel: String = ""
}

final class AimeuBYOKKeychain {
    static let shared = AimeuBYOKKeychain()

    private let service = "com.aiapp.figure.byok"
    private var accountScope: String = ""

    func setActiveAccount(_ accountId: String) {
        accountScope = accountId.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func resetActiveScope() {
        accountScope = ""
    }

    private func resolvedScope() -> String {
        accountScope.isEmpty ? AimeuLocalPreferences.activeAccountScope() : accountScope
    }

    private var keyAccount: String { "provider.key.\(resolvedScope())" }
    private var enabledKey: String { "aimeu.byok.enabled.v1.\(resolvedScope())" }
    private var configKey: String { "aimeu.byok.config.v1.\(resolvedScope())" }

    var isEnabled: Bool {
        get { UserDefaults.standard.bool(forKey: enabledKey) && eligibleKey() != nil }
        set { UserDefaults.standard.set(newValue, forKey: enabledKey) }
    }

    func activeProviderKey() -> String? {
        guard UserDefaults.standard.bool(forKey: enabledKey) else { return nil }
        return eligibleKey()
    }

    // A previously configured custom endpoint may have its own sk- key. Never send
    // it to DeepSeek merely because the release has hidden its provider controls.
    func eligibleKey() -> String? {
        guard !resolvedScope().isEmpty, resolvedScope() != "local", let key = readKey(), AimeuProviderPolicy.validKey(key) else { return nil }
        if !AimeuProviderPolicy.customRouting, let data = UserDefaults.standard.data(forKey: configKey) {
            guard let config = try? JSONDecoder().decode(AimeuBYOKConfig.self, from: data),
                  config == AimeuBYOKConfig() else { return nil }
        }
        return key
    }

    func readConfig() -> AimeuBYOKConfig {
        guard let data = UserDefaults.standard.data(forKey: configKey),
              let cfg = try? JSONDecoder().decode(AimeuBYOKConfig.self, from: data) else {
            return AimeuBYOKConfig()
        }
        return cfg
    }

    func saveConfig(_ config: AimeuBYOKConfig) {
        if let data = try? JSONEncoder().encode(config) {
            UserDefaults.standard.set(data, forKey: configKey)
        }
    }

    func saveKey(_ key: String, config: AimeuBYOKConfig? = nil, enable: Bool = true) -> Bool {
        guard !resolvedScope().isEmpty, resolvedScope() != "local", AimeuProviderPolicy.validKey(key) else { return false }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyAccount,
        ]
        let fields: [String: Any] = [
            kSecValueData as String: Data(key.utf8),
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
        ]
        let status = SecItemUpdate(query as CFDictionary, fields as CFDictionary)
        if status == errSecItemNotFound {
            let item = query.merging(fields) { _, newValue in newValue }
            guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { return false }
        } else if status != errSecSuccess { return false }
        if let config {
            saveConfig(config)
        }
        isEnabled = enable
        return true
    }

    func readKey() -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyAccount,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    func disable() {
        isEnabled = false
    }
}

// MARK: - Bridge for Living Room Settings, BYOK & Data Actions (Leaves B-line AccountAPI untouched)

struct BridgeActionResult {
    let ok: Bool
    let error: String?
    let jobId: String?

    init(ok: Bool, error: String? = nil, jobId: String? = nil) {
        self.ok = ok
        self.error = error
        self.jobId = jobId
    }
}

@MainActor
final class AimeuSessionBridge {
    static let shared = AimeuSessionBridge()

    private let api = AccountAPI()
    private let transport = AccountTransport.shared
    private var keyRequest = UUID()

    private func errorMessage(_ error: Error, fallback: String) -> String {
        if let apiErr = error as? AccountAPIError { return apiErr.userFacing }
        return fallback
    }

    func patchWebSearch(_ enabled: Bool) async -> BridgeActionResult {
        let previous = AimeuLocalPreferences.webSearchEnabled
        struct PatchBody: Encodable { let web_search: Bool }
        do {
            let _: AccountSettings = try await AuthSessionStore.shared.authorizedRequest { token in
                try await transport.patch("/api/v1/settings",
                                          body: PatchBody(web_search: enabled),
                                          token: token,
                                          as: AccountSettings.self)
            }
            AimeuLocalPreferences.webSearchEnabled = enabled
            return BridgeActionResult(ok: true)
        } catch {
            AimeuLocalPreferences.webSearchEnabled = previous
            return BridgeActionResult(ok: false, error: errorMessage(error, fallback: "设置保存失败，已恢复原状态"))
        }
    }

    func patchProfile(userName: String?, herName: String?, characterId: String? = nil, deviceId: String? = nil) async -> BridgeActionResult {
        let cid = (characterId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let did = (deviceId ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanHer = (herName ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            // D4: per-figure nicknames sync via PATCH /api/v1/devices/{did} { name }.
            if !did.isEmpty && !cleanHer.isEmpty {
                try await AuthSessionStore.shared.renameDevice(deviceId: did, name: cleanHer)
                if let userName {
                    _ = try await AuthSessionStore.shared.authorizedRequest { token in
                        try await api.patchMe(token: token, userName: userName, herName: nil)
                    }
                }
                try? await AuthSessionStore.shared.loadMe()
                return BridgeActionResult(ok: true)
            }
            let targetChar = cid.isEmpty ? AuthSessionStore.shared.activeCharacterId : cid
            _ = try await AuthSessionStore.shared.authorizedRequest { token in
                try await api.patchMe(token: token,
                                        userName: userName,
                                        herName: herName,
                                        characterId: herName != nil ? targetChar : nil)
            }
            if !cleanHer.isEmpty {
                AuthSessionStore.shared.setCharacterDisplayName(cleanHer, for: targetChar)
            }
            try? await AuthSessionStore.shared.loadMe()
            return BridgeActionResult(ok: true)
        } catch {
            return BridgeActionResult(ok: false, error: errorMessage(error, fallback: "保存失败，请重试"))
        }
    }

    /// Strict BYOK validation: saves & enables in Keychain ONLY after server `/byok/check` confirms ok == true.
    func validateAndSaveBYOK(_ key: String,
                             baseUrl: String? = nil,
                             apiFormat: String? = nil,
                             models: [String]? = nil,
                             activeModel: String? = nil) async -> BridgeActionResult {
        let account = AuthSessionStore.shared.resolvedAccountId
        guard account != "local", AuthSessionStore.shared.me != nil else {
            return BridgeActionResult(ok: false, error: "请重新登录")
        }
        let request = UUID()
        keyRequest = request
        let rawKey = key.trimmingCharacters(in: .whitespacesAndNewlines)
        let storedKey = (AimeuBYOKKeychain.shared.eligibleKey() ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let effectiveKey = rawKey.isEmpty ? storedKey : rawKey
        guard AimeuProviderPolicy.validKey(effectiveKey) else {
            return BridgeActionResult(ok: false, error: "请检查 DeepSeek Key 是否完整")
        }

        let custom = AimeuProviderPolicy.customRouting
        let cleanBaseUrl = custom ? (baseUrl ?? "").trimmingCharacters(in: .whitespacesAndNewlines) : ""
        if !cleanBaseUrl.isEmpty {
            guard let parsed = URL(string: cleanBaseUrl),
                  let scheme = parsed.scheme?.lowercased(),
                  (scheme == "http" || scheme == "https"),
                  let host = parsed.host, !host.isEmpty else {
                return BridgeActionResult(ok: false, error: "Base URL 需以 http:// 或 https:// 开头")
            }
        }

        let rawFormat = custom ? (apiFormat ?? "").trimmingCharacters(in: .whitespacesAndNewlines) : ""
        let cleanFormat = rawFormat.isEmpty ? "openai-chat" : rawFormat

        var seen = Set<String>()
        var cleanModels: [String] = []
        for item in (custom ? (models ?? []) : []) {
            let trimmed = item.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty, !seen.contains(trimmed) {
                seen.insert(trimmed)
                cleanModels.append(trimmed)
            }
        }
        let rawActive = (activeModel ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanActiveModel = cleanModels.contains(rawActive) ? rawActive : (cleanModels.first ?? "")

        let config = AimeuBYOKConfig(baseUrl: cleanBaseUrl,
                                     apiFormat: cleanFormat,
                                     models: cleanModels,
                                     activeModel: cleanActiveModel)
        do {
            let res = try await AuthSessionStore.shared.authorizedRequest { token in
                guard request == self.keyRequest, account == AuthSessionStore.shared.resolvedAccountId else {
                    throw AccountAPIError.server(code: "request_superseded")
                }
                return try await self.api.byokCheck(token: token,
                                        providerKey: effectiveKey,
                                        baseUrl: cleanBaseUrl.isEmpty ? nil : cleanBaseUrl,
                                        apiFormat: cleanFormat,
                                        model: cleanActiveModel.isEmpty ? nil : cleanActiveModel)
            }
            guard res.ok == true else {
                return BridgeActionResult(ok: false, error: "密钥验证未通过，已保留原配置")
            }
            guard request == keyRequest, account == AuthSessionStore.shared.resolvedAccountId,
                  account == AimeuLocalPreferences.activeAccountScope(), AuthSessionStore.shared.me != nil else {
                return BridgeActionResult(ok: false, error: "账号已切换，请重新验证")
            }
            guard AimeuBYOKKeychain.shared.saveKey(effectiveKey, config: config, enable: true) else {
                return BridgeActionResult(ok: false, error: "密钥未能保存，请重试")
            }
            return BridgeActionResult(ok: true)
        } catch {
            return BridgeActionResult(ok: false, error: errorMessage(error, fallback: "密钥验证失败，已保留原配置"))
        }
    }

    func disableBYOK() {
        keyRequest = UUID()
        AimeuBYOKKeychain.shared.disable()
    }

    func unbindDevice(_ deviceId: String) async -> BridgeActionResult {
        do {
            try await AuthSessionStore.shared.unbindDevice(deviceId: deviceId)
            return BridgeActionResult(ok: true)
        } catch {
            return BridgeActionResult(ok: false, error: errorMessage(error, fallback: "解绑未确认，设备归属保持不变"))
        }
    }

    func deleteAllHistory(characterId: String? = nil, scope: String? = nil, from: Double? = nil, to: Double? = nil) async -> BridgeActionResult {
        let cid = (characterId ?? AuthSessionStore.shared.activeCharacterId).trimmingCharacters(in: .whitespacesAndNewlines)
        let rawScope = (scope ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let resolvedScope = rawScope.isEmpty ? "app_phone" : rawScope
        do {
            let jobId = try await AuthSessionStore.shared.authorizedRequest { token in
                if let from, let to {
                    return try await api.deleteHistory(token: token, from: from, to: to, characterId: cid, scope: resolvedScope)
                }
                return try await api.deleteHistory(token: token, all: true, characterId: cid, scope: resolvedScope)
            }
            guard let jobId, !jobId.isEmpty else {
                return BridgeActionResult(ok: true)
            }
            // C01: 202 { job_id } is only acceptance; poll /data/jobs until a terminal state is confirmed.
            for _ in 0..<15 {
                let jobs = try await AuthSessionStore.shared.authorizedRequest { token in
                    try await api.dataJobs(token: token)
                }
                if let job = jobs.first(where: { $0.id == jobId }) {
                    switch job.state {
                    case "done":
                        return BridgeActionResult(ok: true, jobId: jobId)
                    case "failed", "cancelled":
                        return BridgeActionResult(ok: false, error: "清空任务未完成，原记录已保留", jobId: jobId)
                    default:
                        break
                    }
                }
                try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
            return BridgeActionResult(ok: false, error: "清空任务仍在处理中，原记录暂保留，请稍后刷新", jobId: jobId)
        } catch {
            return BridgeActionResult(ok: false, error: errorMessage(error, fallback: "清空未确认，原记录已保留"))
        }
    }
}
