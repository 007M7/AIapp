import Foundation
import Security

// MARK: - Local Client Preferences (Never sends birthDate / hobby / location upstream)

enum AimeuLocalPreferences {
    private static let birthKey = "aimeu.local.birthdate.v1"
    private static let emailKey = "aimeu.local.email.v1"
    private static let webSearchKey = "aimeu.local.websearch.v1"

    static var birthDate: String {
        get {
            let v = UserDefaults.standard.string(forKey: birthKey) ?? ""
            return v.isEmpty ? "2000-01-01" : v
        }
        set { UserDefaults.standard.set(newValue, forKey: birthKey) }
    }

    static var savedEmail: String {
        get { UserDefaults.standard.string(forKey: emailKey) ?? "" }
        set { UserDefaults.standard.set(newValue, forKey: emailKey) }
    }

    static var webSearchEnabled: Bool {
        get {
            if UserDefaults.standard.object(forKey: webSearchKey) == nil { return true }
            return UserDefaults.standard.bool(forKey: webSearchKey)
        }
        set { UserDefaults.standard.set(newValue, forKey: webSearchKey) }
    }
}

// MARK: - BYOK Keychain Storage (kSecAttrAccessibleWhenUnlockedThisDeviceOnly)

final class AimeuBYOKKeychain {
    static let shared = AimeuBYOKKeychain()

    private let service = "com.aiapp.figure.byok"
    private let keyAccount = "provider.key"
    private let enabledKey = "aimeu.byok.enabled.v1"

    var isEnabled: Bool {
        get { UserDefaults.standard.bool(forKey: enabledKey) && !(readKey() ?? "").isEmpty }
        set { UserDefaults.standard.set(newValue, forKey: enabledKey) }
    }

    func activeProviderKey() -> String? {
        guard isEnabled, let key = readKey(), !key.isEmpty else { return nil }
        return key
    }

    func saveKey(_ key: String, enable: Bool = true) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyAccount,
        ]
        SecItemDelete(query as CFDictionary)
        var item = query
        item[kSecValueData as String] = Data(key.utf8)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
        isEnabled = enable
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

@MainActor
final class AimeuSessionBridge {
    static let shared = AimeuSessionBridge()

    private let api = AccountAPI()
    private let transport = AccountTransport.shared

    func patchWebSearch(_ enabled: Bool) async {
        AimeuLocalPreferences.webSearchEnabled = enabled
        struct PatchBody: Encodable { let web_search: Bool }
        let _: AccountSettings? = try? await AuthSessionStore.shared.authorizedRequest { token in
            try await transport.patch("/api/v1/settings",
                                      body: PatchBody(web_search: enabled),
                                      token: token,
                                      as: AccountSettings.self)
        }
    }

    func patchProfile(userName: String?, herName: String?) async {
        _ = try? await AuthSessionStore.shared.authorizedRequest { token in
            try await api.patchMe(token: token, userName: userName, herName: herName)
        }
        try? await AuthSessionStore.shared.loadMe()
    }

    func validateAndSaveBYOK(_ key: String) async -> Bool {
        let trimmed = key.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.hasPrefix("sk-"), trimmed.count >= 6 else { return false }
        if let res = try? await AuthSessionStore.shared.authorizedRequest({ token in
            try await api.byokCheck(token: token, providerKey: trimmed)
        }), res.ok == false {
            return false
        }
        AimeuBYOKKeychain.shared.saveKey(trimmed, enable: true)
        return true
    }

    func disableBYOK() {
        AimeuBYOKKeychain.shared.disable()
    }

    func deleteAllHistory(characterId: String? = nil) async {
        let cid = characterId ?? AuthSessionStore.shared.activeCharacterId
        _ = try? await AuthSessionStore.shared.authorizedRequest { token in
            try await api.deleteHistory(token: token, all: true, characterId: cid)
        }
    }

    func sendResetCode() async {
        try? await AuthSessionStore.shared.authorizedRequest { token in
            try await api.confirmCode(token: token, purpose: "reset_confirm")
        }
    }

    func resetRelationship(code: String) async {
        _ = try? await AuthSessionStore.shared.authorizedRequest { token in
            try await api.resetRelationship(token: token, code: code)
        }
    }
}
