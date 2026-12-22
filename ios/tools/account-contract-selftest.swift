// Compile with the production AccountAPI.swift only. This test has no URLSession or persistent store.
import Foundation

enum AccountAPIError: Error {
    case server(code: String), http(status: Int, code: String?), invalidURL
}
enum AimeuCharacterRegistry { static let defaultCharacterId = "meu" }
struct EmptyBody: Encodable {}

final class AccountTransport {
    static let shared = AccountTransport()
    let baseURL = URL(string: "https://example.invalid")!
    var response = "{}"
    var path = ""
    var token: String?
    var query: [String:String] = [:]
    var headers: [String:String] = [:]
    var payload: [String:Any] = [:]

    func get<T: Decodable>(_ path: String, query: [String:String] = [:], token: String? = nil, as: T.Type) async throws -> T {
        self.path = path
        self.query = query
        self.token = token
        return try JSONDecoder().decode(T.self, from: Data(response.utf8))
    }

    @discardableResult
    func postNoContent(_ path: String, body: Encodable? = nil, token: String? = nil) async throws -> Data {
        self.path = path
        self.token = token
        guard let body else { payload = [:]; return Data() }
        let bytes = try JSONEncoder().encode(body)
        payload = try JSONSerialization.jsonObject(with: bytes) as! [String:Any]
        return bytes
    }

    func post<T: Decodable>(_ path: String, body: Encodable? = nil, token: String? = nil,
                            extraHeaders: [String:String] = [:], as: T.Type) async throws -> T {
        try await postNoContent(path, body: body, token: token)
        headers = extraHeaders
        return try JSONDecoder().decode(T.self, from: Data(response.utf8))
    }

    func patch<T: Decodable>(_ path: String, body: Encodable? = nil, token: String? = nil, as: T.Type) async throws -> T {
        self.path = path
        self.token = token
        if let body {
            let bytes = try JSONEncoder().encode(body)
            payload = try JSONSerialization.jsonObject(with: bytes) as! [String:Any]
        } else {
            payload = [:]
        }
        return try JSONDecoder().decode(T.self, from: Data(response.utf8))
    }
    func delete<T: Decodable>(_ path: String, token: String? = nil, as: T.Type) async throws -> T { fatalError() }
    @discardableResult func deleteNoContent(_ path: String, token: String? = nil) async throws -> Data {
        self.path = path
        self.token = token
        return Data()
    }
}

@main struct AccountContractTests {
    static func main() async throws {
        let wire = AccountTransport()
        let api = AccountAPI(transport: wire)
        let token = "local-fixture"
        let key = "sk-" + String(repeating: "x", count: 24)
        precondition(!AimeuProviderPolicy.customRouting)
        for invalid in ["sk-", "x-" + key, key + "\r\nother", "sk-abc def", key + "\n"] {
            precondition(!AimeuProviderPolicy.validKey(invalid))
        }
        wire.response = #"{"ok":true}"#
        _ = try await api.byokCheck(token: token, providerKey: key, baseUrl: "https://old.invalid",
                                    apiFormat: "custom", model: "previous")
        precondition(wire.path == "/api/v1/byok/check" && wire.headers == ["X-Provider-Key":key])
        precondition(wire.payload.isEmpty)
        wire.response = #"{"turn_id":"one","reply_text":"OK"}"#
        _ = try await api.talk(token: token, text: "example", idem: "i", characterId: "meu",
                               providerKey: key, baseUrl: "https://old.invalid", apiFormat: "custom", model: "previous")
        precondition(wire.path == "/api/v1/talk" && wire.headers == ["X-Provider-Key":key])
        precondition(Set(wire.payload.keys) == ["text", "idem", "character_id"])
        _ = try await api.talk(token: token, text: "example", idem: "j", characterId: "meu")
        precondition(wire.headers.isEmpty)
        print("PASS D1: only the DeepSeek key header on check and talk")

        for malformed in ["{}", #"{"devices":null}"#, #"{"devices":[{}]}"#] {
            wire.response = malformed
            do { _ = try await api.devices(token: token); fatalError("Invalid device list treated as unbound") }
            catch is DecodingError {}
        }
        wire.response = #"{"devices":[]}"#
        let none = try await api.devices(token: token)
        precondition(none.isEmpty)
        wire.response = #"{"devices":[{"device_id":"d","character_id":"xiaojing"}]}"#
        let bound = try await api.devices(token: token)
        wire.response = #"{"devices":[{"device_id":"one","online":true,"battery_pct":27},{"device_id":"two","online":false,"battery_pct":61},{"device_id":"third","online":true,"battery_pct":101}]}"#
        let boards = try await api.devices(token: token)
        precondition(boards[0].batteryReading(liveDeviceID: "two", livePercent: 79) == 27)
        precondition(boards[1].batteryReading(liveDeviceID: "one", livePercent: 79) == nil)
        precondition(boards[1].batteryReading(liveDeviceID: "two", livePercent: 0) == 0)
        precondition(boards[2].batteryReading(liveDeviceID: "third", livePercent: -1) == nil)
        precondition(boards[0].batteryReading(liveDeviceID: "one", livePercent: 89.1) == 89.1)
        print("PASS battery: stable device ID, fresh telemetry, online fallback, zero and invalid values")
        precondition(bound.first?.deviceId == "d" && bound.first?.characterId == "xiaojing")
        print("PASS D7: an absent list is not a confirmed unbind")

        let kinds = ["terms", "privacy", "sensitive"]
        let hashes = ["a", "b", "c"].map { String(repeating: $0, count: 64) }
        var records: [String:Any] = [:]
        for (i, kind) in kinds.enumerated() {
            records[kind] = ["version": "v\(i)", "text_sha": hashes[i], "accepted_sha": [hashes[0]]] as [String:Any]
        }
        let json = try JSONSerialization.data(withJSONObject: ["documents":records])
        wire.response = String(decoding: json, as: UTF8.self)
        let snapshot = try await api.consentMetadata()
        precondition(wire.path == "/api/v1/auth/consent-meta" && wire.token == nil && wire.query.isEmpty)
        var confirmed: [String:ConsentItem] = [:]
        for (i, detail) in snapshot.required.enumerated() {
            let (kind, document) = detail
            try await api.submitConsent(token: token, kind: kind, document: document)
            precondition(wire.path == "/api/v1/consents" && wire.token == token)
            precondition(wire.payload["kind"] as? String == kinds[i])
            precondition(wire.payload["text_sha"] as? String == hashes[i])
            precondition(wire.payload["version"] as? String == "v\(i)")
            precondition(wire.payload["granted"] as? Bool == true)
            confirmed[kind.rawValue] = ConsentItem(version: document.version, granted: true, at: nil)
            precondition(snapshot.missing(in: confirmed).count == 2 - i)
        }
        confirmed["terms"] = ConsentItem(version: "old", granted: true, at: nil)
        confirmed["sensitive"] = ConsentItem(version: "v2", granted: false, at: nil)
        precondition(snapshot.missing(in: confirmed).map { $0.0.rawValue } == ["terms","sensitive"])
        for bad in [nil, ["version":"v1","text_sha":"BAD"], ["version":" ","text_sha":hashes[0]],
                    ["version":"v2","text_sha":hashes[2].uppercased()], ["version":"v3","accepted_sha":hashes[0]]] {
            records["privacy"] = bad
            let malformed = try JSONSerialization.data(withJSONObject: records)
            precondition((try? JSONDecoder().decode(ConsentMetadata.self, from: malformed)) == nil)
        }
        print("PASS consent-meta: anonymous lookup, three independent receipts, versioned retry, malformed metadata")

        wire.response = #"{"account_id":"a","character_id":"meu","day":"2026-12-21","revision":2,"read_revision":1,"pages":[{"id":"page-10","slot":"noon","text":"test","source":"nightly","at":100}]}"#
        let diary = try await api.roleDiary(token: token, characterId: "meu", day: nil)
        precondition(wire.path == "/api/v1/diary" && wire.query == ["character_id":"meu"])
        precondition(diary.pages.first?.id == "page-10" && diary.pages.first?.slot == "noon" && diary.read_revision == 1)
        precondition(RoleDiaryDay.validDay("2028-02-29") && !RoleDiaryDay.validDay("2026-02-29"))
        _ = try await api.roleDiary(token: token, characterId: "meu", day: diary.day)
        precondition(wire.query == ["character_id":"meu", "day":diary.day])
        wire.response = #"{"ok":true}"#
        try await api.markRoleDiaryRead(token: token, characterId: "meu", day: diary.day, revision: 2)
        precondition(wire.path == "/api/v1/diary/read" && wire.token == token)
        precondition(Set(wire.payload.keys) == ["character_id","day","revision"])
        precondition(wire.payload["revision"] as? Int == 2)
        wire.response = #"{"ok":false}"#
        do {
            try await api.markRoleDiaryRead(token: token, characterId: "meu", day: diary.day, revision: 2)
            fatalError("Unconfirmed receipt accepted")
        } catch AccountAPIError.server(code: "diary_unconfirmed") {}
        print("PASS D7: server day, historical query, metadata-only read receipt, false acknowledgement")

        // v2.3.0: device rename, pairing code, device firmware/service_ready null preservation
        wire.response = #"{"devices":[{"device_id":"d1","kind":"figure","name":"海风","paired_at":1,"last_seen_at":null,"character_id":"xiaojing","online":false,"battery_pct":null,"service_ready":null,"firmware":null}]}"#
        let renamed = try await api.renameDevice(token: token, deviceId: "d1", name: "海风")
        precondition(wire.path == "/api/v1/devices/d1" && wire.payload["name"] as? String == "海风")
        precondition(renamed.first?.firmware == nil && renamed.first?.serviceReady == nil)
        do { _ = try await api.renameDevice(token: token, deviceId: "d1", name: "一二三四五六七八九十十一"); fatalError("Long device name accepted") }
        catch AccountAPIError.server(code: "bad_name") {}
        wire.response = #"{"code":"123456","expires_at":1700000300}"#
        let pair = try await api.startPairing(token: token)
        precondition(wire.path == "/api/v1/devices/pairing" && pair.code == "123456" && pair.expiresAt == 1700000300)

        // v2.3.0: stickers registry + pure-sticker talk
        wire.response = #"{"version":"s1","stickers":[{"sticker_id":"meu-wave","label":"挥手","category":"greet","asset_path":"/stickers/meu-wave.webp","enabled":true,"updated_at":100}]}"#
        let catalog = try await api.stickers(token: token)
        precondition(wire.path == "/api/v1/stickers" && catalog.version == "s1" && catalog.stickers.first?.stickerId == "meu-wave")
        wire.response = #"{"turn_id":"t_s1","reply_text":"你好呀","session_start_label":true,"two_hour_due":false,"dependency_hint":false}"#
        let talkRes = try await api.talk(token: token, text: "", idem: "i-sticker", characterId: "meu", replyToId: "t_prev", stickerId: "meu-wave")
        precondition(talkRes.sessionStartLabel == true && talkRes.twoHourDue == false && talkRes.dependencyHint == false)
        precondition(wire.payload["text"] as? String == "" && wire.payload["sticker_id"] as? String == "meu-wave" && wire.payload["reply_to_id"] as? String == "t_prev")

        // v2.3.0: history whitelist, direction, range, TurnDTO extended fields
        wire.response = #"{"turns":[{"turn_id":"t1","at":100,"user_text":"","assistant_text":"hi","status":"done","source":"app_text","byok":false,"character_id":"meu","msg_type":"sticker","reply_to_id":"t0","sticker_id":"meu-wave","has_user_audio":false,"has_assistant_audio":false}],"next_cursor":"c2"}"#
        let h = try await api.history(token: token, cursor: "c1", limit: 20, characterId: "meu", direction: "backward", query: "hi", day: "2026-12-22")
        precondition(wire.query["direction"] == "backward" && wire.query["q"] == "hi" && wire.query["day"] == "2026-12-22")
        precondition(h.turns?.first?.msgType == "sticker" && h.turns?.first?.stickerId == "meu-wave" && h.turns?.first?.hasUserAudioFlag == false)
        do { _ = try await api.history(token: token, cursor: nil, direction: "backward", from: 1, to: 2, day: "2026-12-22"); fatalError("day + from/to accepted") }
        catch AccountAPIError.server(code: "bad_range") {}
        do { _ = try await api.history(token: token, cursor: nil, query: String(repeating: "a", count: 101)); fatalError("overlong q accepted") }
        catch AccountAPIError.server(code: "bad_query") {}

        // v2.3.0: history/delete scope app_phone (all & range)
        wire.response = #"{"job_id":"j1","character_id":"meu","covers":"app_phone","scope":"app_phone"}"#
        let j1 = try await api.deleteHistory(token: token, all: true, characterId: "meu", scope: "app_phone")
        precondition(j1 == "j1" && wire.payload["all"] as? Bool == true && wire.payload["scope"] as? String == "app_phone")
        let j2 = try await api.deleteHistory(token: token, from: 10.5, to: 20.5, characterId: "meu", scope: "app_phone")
        precondition(j2 == "j1" && (wire.payload["from"] as? Double == 10.5) && (wire.payload["to"] as? Double == 20.5) && wire.payload["scope"] as? String == "app_phone")
        do { _ = try await api.deleteHistory(token: token, all: true, characterId: "meu", scope: "all"); fatalError("invalid delete scope accepted") }
        catch AccountAPIError.server(code: "delete_scope_unsupported") {}
        print("PASS v2.3.0: devices rename/pairing/nulls, stickers, pure-sticker talk, history whitelist, delete app_phone")

        // Item 6: explicit character_id required whenever patching her_name; GET /me accepts character_id
        wire.response = #"{"account_id":"a1","needs_age":false,"needs_profile":false,"her_name":"meu","user_name":"用户"}"#
        _ = try await api.me(token: token, characterId: "meu")
        precondition(wire.path == "/api/v1/me" && wire.query == ["character_id": "meu"])
        _ = try await api.patchMe(token: token, userName: "用户", herName: "meu", characterId: "meu")
        precondition(wire.path == "/api/v1/me" && wire.payload["character_id"] as? String == "meu" && wire.payload["her_name"] as? String == "meu")
        do {
            _ = try await api.patchMe(token: token, userName: "用户", herName: "meu", characterId: nil)
            fatalError("her_name patch without character_id accepted")
        } catch AccountAPIError.server(code: "missing_character_id") {}

        // Item 7: optional assistant_sticker_id decodes cleanly on TalkReply and TurnDTO (present & omitted/null)
        wire.response = #"{"turn_id":"t_ast1","reply_text":"好呀","assistant_sticker_id":"meu-laugh"}"#
        let astReply = try await api.talk(token: token, text: "hi", idem: "i-ast1", characterId: "meu")
        precondition(astReply.assistantStickerId == "meu-laugh")
        wire.response = #"{"turn_id":"t_ast2","reply_text":"嗯嗯","assistant_sticker_id":null}"#
        let astNull = try await api.talk(token: token, text: "hi", idem: "i-ast2", characterId: "meu")
        precondition(astNull.assistantStickerId == nil)
        wire.response = #"{"turns":[{"turn_id":"t_ast1","at":100,"user_text":"hi","assistant_text":"好呀","source":"app_text","character_id":"meu","assistant_sticker_id":"meu-laugh"},{"turn_id":"t_ast2","at":101,"user_text":"hi","assistant_text":"嗯嗯","source":"app_text","character_id":"meu"}],"next_cursor":null}"#
        let astHist = try await api.history(token: token, cursor: nil, characterId: "meu")
        precondition(astHist.turns?[0].assistantStickerId == "meu-laugh")
        precondition(astHist.turns?[1].assistantStickerId == nil)
        print("PASS b10: explicit character_id on her_name, optional assistant_sticker_id decode")
    }
}
