import Foundation

/// Mirror of `apps/ios/LivingRoomAssets/core/character-registry.mjs` (v2.0, meu-first).
/// Primary key is ALWAYS `character_id` (never display name or hardware device name).
enum AimeuCharacterID {
    static let meu = "meu"
    static let xiaojing = "xiaojing"
}

enum AimeuCharacterRegistry {
    /// Brand companion meu is the default for every account (incl. accounts without a figure).
    static let defaultCharacterId = AimeuCharacterID.meu

    static let displayNames: [String: String] = [
        AimeuCharacterID.meu: "meu",
        AimeuCharacterID.xiaojing: "小鲸",
    ]

    static func isKnown(_ id: String) -> Bool { displayNames[id] != nil }

    static func displayName(_ id: String) -> String { displayNames[id] ?? "meu" }

    /// Mirror of `resolveInitialCharacter` in the web registry.
    /// `devices` come from `GET /api/v1/devices`; legacy devices without `character_id`
    /// that were bound as a figure (`kind == "figure"`) are treated as Xiaojing.
    static func resolvedCharacterId(for device: DeviceDTO) -> String? {
        if let cid = device.characterId, isKnown(cid) { return cid }
        if device.kind == "figure" { return AimeuCharacterID.xiaojing }
        return nil
    }

    static func resolveInitialCharacter(savedCharacterId: String?, devices: [DeviceDTO], hasLegacyXiaojingHistory: Bool = false) -> String {
        if let saved = savedCharacterId, isKnown(saved) {
            if saved == AimeuCharacterID.meu { return saved }
            let stillBound = devices.contains { resolvedCharacterId(for: $0) == saved }
            if stillBound || hasLegacyXiaojingHistory { return saved }
        }
        if let bound = devices.compactMap({ resolvedCharacterId(for: $0) }).first { return bound }
        if hasLegacyXiaojingHistory { return AimeuCharacterID.xiaojing }
        return AimeuCharacterID.meu
    }

    static func unlockedCharacters(devices: [DeviceDTO], hasLegacyXiaojingHistory: Bool = false) -> [String] {
        var ids = [AimeuCharacterID.meu]
        for device in devices {
            if let cid = resolvedCharacterId(for: device), !ids.contains(cid) { ids.append(cid) }
        }
        if hasLegacyXiaojingHistory, !ids.contains(AimeuCharacterID.xiaojing) { ids.append(AimeuCharacterID.xiaojing) }
        return ids
    }
}
