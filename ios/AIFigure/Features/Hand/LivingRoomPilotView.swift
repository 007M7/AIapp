import SwiftUI
import WebKit
import Combine
import AVFoundation
import CryptoKit

@MainActor final class LivingRoomController: ObservableObject {
    let device = DevicePilotStore()
    let nearby = NearbyDeviceStore()
    let microphone = MobileVoiceRecorder()
    let volumeBridge = SystemVolumeBridge()
    let history = DeviceChatStore()
    let environment = LocalEnvironmentSync()
    @Published var showDevice = false
    weak var webView: WKWebView?
    private var subscriptions = Set<AnyCancellable>()
    private var held = false
    private var pressID = UUID()
    private var started = false
    private var isForeground = true
    private var audioPlayer: AVAudioPlayer?
    private var playingKey = ""
    private var playingState = "idle"
    private var audioRequestID = UUID()
    private var audioPrefetching = false
    private var accountTurns: [[String: Any]]?
    private var accountTurnsAccountId = ""
    private var accountTurnsCharacterId = ""
    private var accountHistoryCursor: String?
    private var accountHistoryHasOlder = false
    private var accountHistoryDirection = "backward"
    private var scopeHash: String {
        let key = "\(AuthSessionStore.shared.resolvedAccountId)/\(AuthSessionStore.shared.activeCharacterId)/\(device.chatScope)"
        return SHA256.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined()
    }
    private var audioCacheRoot: URL? {
        guard let root = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        let folder = root.appendingPathComponent("ChatAudio", isDirectory: true).appendingPathComponent(scopeHash, isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }
    private func audioFile(_ id: String, _ side: String) -> URL? {
        guard id.range(of: "^[0-9a-f]{32}$", options: .regularExpression) != nil, ["user", "assistant"].contains(side) else { return nil }
        return audioCacheRoot?.appendingPathComponent(id + "-" + side + ".wav")
    }
    private func cacheAudio(_ id: String, _ side: String) async throws -> URL {
        guard let file = audioFile(id, side) else { throw LabClientError(status: nil, message: "语音信息无效") }
        if FileManager.default.fileExists(atPath: file.path) { return file }
        guard figureActive else { throw LabClientError(status: nil, message: "本机未保存这段原声") }
        let data = try await device.chatAudio(id: id, side: side)
        try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        return file
    }
    private func prefetchAudio() {
        guard figureActive, device.connected, !audioPrefetching else { return }
        let owner = scopeHash
        let candidates = history.cache.turns.flatMap { turn -> [(String, String)] in
            var items: [(String, String)] = []
            if (turn.userAudioBytes ?? 0) > 0 { items.append((turn.id, "user")) }
            if (turn.assistantAudioBytes ?? 0) > 0 { items.append((turn.id, "assistant")) }
            return items
        }.filter { pair in guard let file = audioFile(pair.0, pair.1) else { return false }; return !FileManager.default.fileExists(atPath: file.path) }
        guard !candidates.isEmpty else { return }; audioPrefetching = true
        Task {
            defer { audioPrefetching = false }
            for (id, side) in candidates { guard figureActive, owner == scopeHash, device.connected else { return }; do { _ = try await cacheAudio(id, side) } catch { return } }
        }
    }
    private func playAudio(_ id: String, _ side: String) {
        guard !microphone.active && !microphone.preparing else { return }
        let key = id + ":" + side
        if playingKey == key, let player = audioPlayer {
            if player.isPlaying { player.pause(); playingState = "paused" }
            else if player.currentTime < player.duration { player.play(); playingState = "playing" }
            else { player.currentTime = 0; player.play(); playingState = "playing" }
            publish(); return
        }
        audioRequestID = UUID(); let stamp = audioRequestID; audioPlayer?.stop(); audioPlayer = nil; playingKey = key; playingState = "loading"; publish()
        Task {
            do {
                let file = try await cacheAudio(id, side); guard stamp == audioRequestID else { return }
                let audio = try AVAudioPlayer(contentsOf: file); audio.delegate = audioDelegate; audio.prepareToPlay(); guard audio.play() else { throw LabClientError(status: nil, message: "语音播放失败") }
                audioPlayer = audio; playingState = "playing"; publish()
            } catch { guard stamp == audioRequestID else { return }; playingKey = ""; playingState = "idle"; publish(); webView?.evaluateJavaScript("window.pilotAudioFailed && window.pilotAudioFailed()", completionHandler: nil) }
        }
    }
    private lazy var audioDelegate = PilotAudioDelegate { [weak self] player in
        guard let self, self.audioPlayer === player else { return }
        self.playingKey = ""; self.playingState = "idle"; self.publish()
    }
    private struct PendingText: Codable { let text: String; let created: Date; var operationID: String? = nil }
    private var pendingText: PendingText?
    private var pendingFile: URL? {
        guard let root = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        return root.appendingPathComponent("living-room-pending-\(scopeHash).json")
    }
    private func savePending(_ pending: PendingText) -> Bool {
        guard let file = pendingFile, let data = try? JSONEncoder().encode(pending) else { return false }
        do { try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]); pendingText = pending; return true }
        catch { return false }
    }
    private func clearPending() {
        if let file = pendingFile { try? FileManager.default.removeItem(at: file) }
        pendingText = nil
    }

    init() {
        device.objectWillChange.sink { [weak self] _ in self?.scheduleUpdate() }.store(in: &subscriptions)
        nearby.objectWillChange.sink { [weak self] _ in self?.scheduleUpdate() }.store(in: &subscriptions)
        microphone.objectWillChange.sink { [weak self] _ in self?.scheduleUpdate() }.store(in: &subscriptions)
        history.objectWillChange.sink { [weak self] _ in self?.scheduleUpdate() }.store(in: &subscriptions)
        environment.objectWillChange.sink { [weak self] _ in self?.scheduleUpdate() }.store(in: &subscriptions)
        AuthSessionStore.shared.$activeCharacterId.dropFirst().sink { [weak self] newValue in
            Task { @MainActor [weak self] in
                guard let self, newValue == AuthSessionStore.shared.activeCharacterId else { return }
                self.volumeBridge.setForeground(self.isForeground && self.figureActive)
                if self.isForeground && self.figureActive {
                    self.device.resume(); self.nearby.resume(); self.history.start(self.device)
                } else {
                    // Browsing an archive does not activate the hardware.
                    self.history.stop(); self.device.pause(); self.nearby.close()
                }
                self.accountTurns = nil
                self.accountTurnsCharacterId = ""
                self.accountHistoryCursor = nil
                self.accountHistoryHasOlder = false
                self.publish()
                await self.refreshAccountHistory()
            }
        }.store(in: &subscriptions)
        microphone.$ready.compactMap { $0 }.sink { [weak self] data in
            guard let self else { return }
            if self.figureActive { self.device.sendVoice(data) }
            self.microphone.ready = nil
        }.store(in: &subscriptions)
        nearby.$gateway.compactMap { $0 }.sink { [weak self] code in
            guard let self, !self.device.connecting,
                  !self.device.connected || self.device.address != code.server else { return }
            Task { await self.device.importCode(code) }
        }.store(in: &subscriptions)
    }

    /// A read-only Xiaojing archive may fetch diary pages but never starts device channels.
    private var figureActive: Bool {
        let session = AuthSessionStore.shared
        return session.activeCharacterId == AimeuCharacterID.xiaojing && session.hasBoundXiaojingDevice
    }

    func start() {
        guard !started else { return }; started = true
        if let file = pendingFile, let data = try? Data(contentsOf: file) { pendingText = try? JSONDecoder().decode(PendingText.self, from: data) }
        if isForeground && figureActive { device.resume(); nearby.resume(); history.start(device) }
        volumeBridge.configure(device: device, nearby: nearby); volumeBridge.setForeground(isForeground && figureActive)
        environment.refreshIfNeeded()
        Task { await refreshAccountHistory() }
    }

    func setActive(_ active: Bool) {
        isForeground = active
        volumeBridge.setForeground(active && figureActive)
        if active {
            if figureActive { device.resume(); nearby.resume(); history.start(device) }
            environment.refreshIfNeeded()
            Task {
                let session = AuthSessionStore.shared
                if !session.devices.isEmpty { await session.loadDevices(passive: true) }
                await session.refreshUsage()
                await refreshAccountHistory()
                scheduleUpdate()
            }
        } else {
            audioRequestID = UUID(); audioPlayer?.stop(); audioPlayer = nil; playingKey = ""; playingState = "idle"
            held = false; pressID = UUID(); microphone.finish(cancel: true); history.stop(); device.pause(); nearby.close()
        }
    }

    func pushHandheldTilt(nx: Double, ny: Double, lift: Double) {
        let js = String(format: "window.setHandheldTilt && window.setHandheldTilt(%.4f,%.4f,%.4f)", locale: Locale(identifier: "en_US_POSIX"), nx, ny, lift)
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func mapTurnDTO(_ turn: TurnDTO) -> [String: Any] {
        var dict: [String: Any] = [
            "turn_id": turn.turnId,
            "at": turn.at,
            "user_text": turn.userText,
            "assistant_text": turn.assistantText,
            "msg_type": turn.msgType ?? "text",
            "has_user_audio": turn.hasUserAudioFlag,
            "has_assistant_audio": turn.hasAssistantAudioFlag,
        ]
        if let st = turn.status { dict["status"] = st }
        if let src = turn.source { dict["source"] = src }
        if let byok = turn.byok { dict["byok"] = byok }
        if let cid = turn.characterId { dict["character_id"] = cid }
        if let replyTo = turn.replyToId, !replyTo.isEmpty { dict["reply_to_id"] = replyTo }
        if let sticker = turn.stickerId, !sticker.isEmpty { dict["sticker_id"] = sticker }
        if let astSticker = turn.assistantStickerId, !astSticker.isEmpty { dict["assistant_sticker_id"] = astSticker }
        return dict
    }

    private func refreshAccountHistory(older: Bool = false) async {
        let account = AuthSessionStore.shared.resolvedAccountId
        let active = AuthSessionStore.shared.activeCharacterId
        let direction = accountHistoryDirection
        if older {
            guard accountTurnsAccountId == account,
                  accountTurnsCharacterId == active,
                  let cursor = accountHistoryCursor, !cursor.isEmpty else { return }
        }
        let requestCursor = older ? accountHistoryCursor : nil
        let page: HistoryPage
        do {
            page = try await AuthSessionStore.shared.loadHistory(cursor: requestCursor, limit: 50, direction: direction)
        } catch let AccountAPIError.http(status, code) where status == 400 && code == "bad_cursor" {
            guard account == AuthSessionStore.shared.resolvedAccountId,
                  active == AuthSessionStore.shared.activeCharacterId else { return }
            accountHistoryCursor = nil
            accountHistoryHasOlder = false
            publish()
            return
        } catch {
            return
        }
        // Account or character may have changed while the request was in flight; drop stale results.
        guard account == AuthSessionStore.shared.resolvedAccountId,
              active == AuthSessionStore.shared.activeCharacterId else { return }
        let mapped = (page.turns ?? []).map(mapTurnDTO)
        if older, let existing = accountTurns, accountTurnsAccountId == account, accountTurnsCharacterId == active {
            var seen = Set(existing.compactMap { $0["turn_id"] as? String })
            let olderUnique = mapped.filter { item in
                guard let tid = item["turn_id"] as? String else { return false }
                if seen.contains(tid) { return false }
                seen.insert(tid)
                return true
            }
            accountTurns = olderUnique + existing
        } else {
            accountTurns = mapped
        }
        accountTurnsAccountId = account
        accountTurnsCharacterId = active
        let next = (page.nextCursor ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        accountHistoryCursor = next.isEmpty ? nil : next
        accountHistoryHasOlder = !next.isEmpty
        publish()
    }

    private func scheduleUpdate() { DispatchQueue.main.async { [weak self] in self?.publish() } }

    /// The live channel can still point to the previous figure after a selection change.
    private func batteryReading(for figure: DeviceDTO) -> Double? {
        let live = figureActive && device.connected && device.status?.telemetryFresh == true
        return figure.batteryReading(liveDeviceID: live ? device.status?.deviceId : nil,
                                     livePercent: live ? device.status?.telemetry?.batteryPercent : nil)
    }

    private var batteryText: String {
        guard let selected = AuthSessionStore.shared.activeFigure,
              let pct = batteryReading(for: selected) else { return "--" }
        return "\(Int(pct.rounded()))%"
    }

    /// Device list for settings: only account receipts (`GET /devices`) plus real live state.
    private func figuresPayload() -> [[String: Any]] {
        let session = AuthSessionStore.shared
        let currentSsid = nearby.status?.ssid ?? ""
        return session.devices.map { d in
            let isCurrent = nearby.connected && d.name == nearby.name
                && !session.devices.contains(where: { $0.deviceId != d.deviceId && $0.name == d.name })
            let cloudOnline = device.connected && device.status?.deviceId == d.deviceId
            let liveFw = (isCurrent ? nearby.status?.firmware : nil)?.trimmingCharacters(in: .whitespacesAndNewlines)
            let cloudFw = d.firmware?.trimmingCharacters(in: .whitespacesAndNewlines)
            let fwOpt: String? = (liveFw?.isEmpty == false ? liveFw : (cloudFw?.isEmpty == false ? cloudFw : nil))
            let fwValue: Any = fwOpt.map { $0 as Any } ?? NSNull()
            let readyOpt: Bool? = isCurrent ? nearby.status?.ready : d.serviceReady
            let readyValue: Any = readyOpt.map { $0 as Any } ?? NSNull()
            var dict: [String: Any] = [
                "id": d.deviceId,
                "name": session.displayName(for: d),
                "characterId": AimeuCharacterRegistry.resolvedCharacterId(for: d) ?? "",
                "online": cloudOnline || isCurrent,
                "reportedOnline": d.online == true,
                "wifiSsid": isCurrent ? currentSsid : "",
                "batteryText": "--",
                "firmware": fwValue,
                "serviceReady": readyValue,
            ]
            if let pct = batteryReading(for: d) {
                dict["battery_pct"] = pct
            }
            return dict
        }
    }

    private func pairingPayload() -> [String: Any] {
        let found: [[String: Any]] = nearby.devices.map { ["id": $0.id.uuidString, "name": $0.name, "rssi": $0.rssi] }
        let code = AuthSessionStore.shared.pairingCode
        return [
            "bleConnected": nearby.connected,
            "connecting": nearby.connecting,
            "scanning": nearby.scanning,
            "working": nearby.working,
            "deviceName": nearby.connected ? nearby.name : "",
            "found": found,
            "ssid": nearby.status?.ssid ?? "",
            "wifiReady": (nearby.status?.wifi ?? false) && (nearby.status?.ready ?? false),
            "serviceReady": nearby.status?.ready ?? false,
            "firmware": nearby.status?.firmware ?? "",
            "pairingCode": code?.code ?? "",
            "pairingExpiresAt": code?.expiresAt ?? 0,
            "message": nearby.message,
        ]
    }

    func publish() {
        volumeBridge.configure(device: device, nearby: nearby)
        prefetchAudio()
        let session = AuthSessionStore.shared
        let active = session.activeCharacterId
        let rows: Any
        if let accountTurns, accountTurnsAccountId == session.resolvedAccountId, accountTurnsCharacterId == active {
            rows = accountTurns
        } else {
            // Local cache turns are scoped to the BLE figure chat only; never show them for meu.
            if figureActive {
                let encoder = JSONEncoder()
                guard let turns = try? encoder.encode(history.cache.turns),
                      let decoded = try? JSONSerialization.jsonObject(with: turns) else { return }
                rows = decoded
            } else {
                rows = []
            }
        }
        if figureActive, let pending = pendingText, history.cache.turns.contains(where: { turn in
            PendingTextReceipt.matches(turn, text: pending.text, created: pending.created,
                operationID: pending.operationID,
                currentOperationID: device.operation?.kind == "text" ? device.operation?.id : nil)
        }) {
            clearPending(); webView?.evaluateJavaScript("window.pilotTextAccepted && window.pilotTextAccepted()", completionHandler: nil)
        }

        let byokActive = AimeuBYOKKeychain.shared.isEnabled
        var publicConfig: [String: Any] = ["has_key": AimeuBYOKKeychain.shared.eligibleKey() != nil]
        if AimeuProviderPolicy.customRouting {
            let byokCfg = AimeuBYOKKeychain.shared.readConfig()
            publicConfig["base_url"] = byokCfg.baseUrl
            publicConfig["api_format"] = byokCfg.apiFormat
            publicConfig["models"] = byokCfg.models
            publicConfig["active_model"] = byokCfg.activeModel
        }
        var usageDict: [String: Any] = [
            "byok_active": byokActive,
            "byok_config": publicConfig,
        ]
        if byokActive {
            usageDict["left_ratio"] = 1.0
            usageDict["grade"] = "byok"
        } else if let ratio = session.usage?.leftRatio, ratio.isFinite {
            usageDict["left_ratio"] = min(max(ratio, 0), 1)
            if let grade = session.usage?.grade { usageDict["grade"] = grade }
        } else {
            // Unknown quota: send explicit null so the web layer renders "待接口回执", never 92%.
            usageDict["left_ratio"] = NSNull()
            usageDict["grade"] = NSNull()
        }
        // Real connection only: BLE link or cloud device channel. A bound device in account
        // history does NOT mean the phone is connected to it. meu (no figure) never reports a
        // figure connection or voice capability.
        let figureActiveNow = figureActive
        let isOnline = figureActiveNow && (device.connected || nearby.connected)
        let message = figureActiveNow
            ? (!microphone.message.isEmpty ? microphone.message : (!device.message.isEmpty ? device.message : nearby.message))
            : ""

        let payload: [String: Any] = [
            "state": isOnline ? device.stateTitle : AimeuL10n.text("未连接", "Disconnected"),
            "connected": isOnline,
            "figureActive": figureActiveNow,
            "batteryText": batteryText,
            "characterId": active,
            "activeFigureId": session.activeFigureId ?? "",
            "unlockedCharacters": session.unlockedCharacters,
            "characterNames": AimeuCharacterRegistry.displayNames,
            "readOnly": session.isActiveCharacterReadOnly,
            "accountId": session.resolvedAccountId,
            "herName": session.herName,
            "userName": session.userName.isEmpty ? AimeuL10n.text("朋友", "Friend") : session.userName,
            "email": AimeuLocalPreferences.savedEmail,
            "birth": AimeuLocalPreferences.birthDate,
            "devicesLoading": !session.devicesLoaded,
            "usage": usageDict,
            "settings": ["web_search": AimeuLocalPreferences.webSearchEnabled],
            "chatCapabilities": ["deleteScope": "app_phone"],
            "stickersVersion": session.stickersVersion ?? "",
            "stickers": session.stickers.map(\.webValue),
            "environment": [
                "weather": environment.weather,
                "source": environment.source,
                "minute": environment.currentMinute,
                "autoHoliday": true,
            ],
            "figures": figuresPayload(),
            "pairing": pairingPayload(),
            "canTalk": figureActiveNow && device.canBeginVoice,
            "recording": figureActiveNow && microphone.active,
            "preparing": figureActiveNow && (microphone.preparing || device.interrupting),
            "message": message,
            "thinking": figureActiveNow && (device.status?.telemetry?.state == "WAIT" || device.sending) && (history.cache.turns.last?.assistantText.isEmpty ?? true),
            "audioKey": playingKey,
            "audioState": playingState,
            "pendingUncertain": figureActiveNow && (device.operation?.status == "unknown" || (!device.message.isEmpty && !device.sending)),
            "turns": rows,
            "hasOlder": (accountTurns != nil && accountTurnsAccountId == session.resolvedAccountId && accountTurnsCharacterId == active) ? accountHistoryHasOlder : (figureActiveNow && history.cache.hasOlder),
            "historyNote": figureActiveNow ? history.note : "",
            "pendingText": figureActiveNow ? (pendingText?.text ?? "") : "",
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.receivePilotState && window.receivePilotState(\(json))", completionHandler: nil)
    }

    private func pushActionResult(fn: String, reqId: String?, action: String, ok: Bool, error: String? = nil, extra: [String: Any] = [:]) {
        var dict: [String: Any] = ["action": action, "ok": ok]
        if let reqId, !reqId.isEmpty { dict["reqId"] = reqId }
        if let error, !error.isEmpty { dict["error"] = error }
        for (k, v) in extra { dict[k] = v }
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.\(fn) && window.\(fn)(\(json))", completionHandler: nil)
    }

    func receive(_ message: [String: Any]) {
        guard let type = message["type"] as? String else { return }
        switch type {
        case "ready":
            start(); publish()
        case "settings":
            if let ssid = message["ssid"] as? String, !ssid.isEmpty, nearby.connected {
                nearby.command("wifi", fields: ["s": ssid, "p": ""])
            } else {
                showDevice = true
            }
        case "wifi-connect":
            let reqId = message["reqId"] as? String
            if let ssid = message["ssid"] as? String, !ssid.isEmpty,
               let password = message["password"] as? String, nearby.connected {
                // C05: refuse to send Wi-Fi credentials when BLE peer conflicts with the selected bound figure.
                if let targetId = (message["deviceId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
                   !targetId.isEmpty,
                   let selected = AuthSessionStore.shared.devices.first(where: { $0.deviceId == targetId }) {
                    let expectedName = (selected.name ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                    let peerName = nearby.name.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !expectedName.isEmpty, !peerName.isEmpty,
                       peerName != expectedName,
                       AuthSessionStore.shared.devices.contains(where: { $0.deviceId != targetId && ($0.name ?? "") == peerName }) {
                        pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "wifi-connect", ok: false, error: "当前蓝牙连接的手办与所选设备不一致，请重新连接对应手办")
                        return
                    }
                }
                nearby.command("wifi", fields: ["s": ssid, "p": password])
            }
        case "ble-scan":
            nearby.scan()
        case "ble-connect":
            if let id = message["id"] as? String, let uuid = UUID(uuidString: id),
               let found = nearby.devices.first(where: { $0.id == uuid }) {
                nearby.connect(found)
            }
        case "refresh-devices":
            let passive = message["passive"] as? Bool == true
            Task {
                await AuthSessionStore.shared.loadDevices(passive: passive)
                publish()
            }
        case "start-pairing":
            let reqId = message["reqId"] as? String
            let owner = AuthSessionStore.shared.resolvedAccountId
            Task {
                do {
                    let res = try await AuthSessionStore.shared.startPairing()
                    guard owner == AuthSessionStore.shared.resolvedAccountId else { return }
                    publish()
                    pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "start-pairing", ok: true, extra: [
                        "code": res.code,
                        "expiresAt": res.expiresAt,
                    ])
                } catch {
                    guard owner == AuthSessionStore.shared.resolvedAccountId else { return }
                    let errMsg = (error as? AccountAPIError)?.userFacing ?? "获取配对码失败，请重试"
                    pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "start-pairing", ok: false, error: errMsg)
                }
            }
        case "refresh-stickers":
            Task {
                await AuthSessionStore.shared.loadStickers()
                publish()
            }
        case "select-figure":
            if let deviceId = (message["deviceId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
               !deviceId.isEmpty {
                AuthSessionStore.shared.setActiveFigure(deviceId)
                publish()
            }
        case "device-unbind":
            let reqId = message["reqId"] as? String
            guard let deviceId = (message["deviceId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !deviceId.isEmpty else {
                pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "device-unbind", ok: false, error: "缺少设备标识")
                return
            }
            let owner = AuthSessionStore.shared.resolvedAccountId
            Task {
                guard owner == AuthSessionStore.shared.resolvedAccountId else { return }
                let res = await AimeuSessionBridge.shared.unbindDevice(deviceId)
                guard owner == AuthSessionStore.shared.resolvedAccountId else { return }
                if res.ok && !figureActive {
                    history.stop(); device.pause(); nearby.close()
                }
                publish()
                pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "device-unbind", ok: res.ok, error: res.error)
            }
        case "settings-patch":
            let reqId = message["reqId"] as? String
            let uName = message["user_name"] as? String
            let hName = message["her_name"] as? String
            let cid = message["character_id"] as? String
            let did = message["device_id"] as? String
            let webSearch = message["web_search"] as? Bool
            Task {
                var ok = true
                var errMsg: String?
                if uName != nil || hName != nil {
                    let res = await AimeuSessionBridge.shared.patchProfile(userName: uName, herName: hName, characterId: cid, deviceId: did)
                    if !res.ok { ok = false; errMsg = res.error }
                }
                if let webSearch {
                    let res = await AimeuSessionBridge.shared.patchWebSearch(webSearch)
                    if !res.ok { ok = false; errMsg = errMsg ?? res.error }
                }
                publish()
                pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "settings-patch", ok: ok, error: errMsg)
            }
        case "byok-save":
            let account = AuthSessionStore.shared.resolvedAccountId
            let reqId = message["reqId"] as? String
            let key = (message["key"] as? String) ?? ""
            let baseUrl = AimeuProviderPolicy.customRouting ? message["base_url"] as? String : nil
            let apiFormat = AimeuProviderPolicy.customRouting ? message["api_format"] as? String : nil
            let models = AimeuProviderPolicy.customRouting ? message["models"] as? [String] : nil
            let activeModel = AimeuProviderPolicy.customRouting ? message["active_model"] as? String : nil
            Task {
                guard account == AuthSessionStore.shared.resolvedAccountId else { return }
                let res = await AimeuSessionBridge.shared.validateAndSaveBYOK(
                    key,
                    baseUrl: baseUrl,
                    apiFormat: apiFormat,
                    models: models,
                    activeModel: activeModel
                )
                guard account == AuthSessionStore.shared.resolvedAccountId else { return }
                publish()
                pushActionResult(fn: "receiveSettingsActionResult", reqId: reqId, action: "byok-save", ok: res.ok, error: res.error)
            }
        case "byok-disable":
            AimeuSessionBridge.shared.disableBYOK()
            publish()
        case "switch-character":
            if let cid = message["character_id"] as? String {
                if AuthSessionStore.shared.setActiveCharacter(cid) {
                    publish()
                }
            }
        case "history":
            Task {
                if figureActive {
                    await history.refresh(device, older: true)
                }
                await refreshAccountHistory(older: true)
            }
        case "diary-day", "diary-read":
            let session = AuthSessionStore.shared
            let account = session.resolvedAccountId
            let active = session.activeCharacterId
            guard let reqId = message["reqId"] as? String, !reqId.isEmpty,
                  message["accountId"] as? String == account,
                  message["characterId"] as? String == active else { return }
            let day = message["day"] as? String
            let revision = message["revision"] as? Int
            Task {
                var extra: [String: Any] = ["accountId": account, "characterId": active]
                do {
                    if type == "diary-read" {
                        guard let day, let revision else { return }
                        try await session.markRoleDiaryRead(account: account, character: active, day: day, revision: revision)
                        extra["day"] = day
                        extra["revision"] = revision
                    } else {
                        let entry = try await session.roleDiary(account: account, character: active, day: day)
                        extra["diaryDay"] = entry.webValue
                    }
                    guard session.resolvedAccountId == account, session.activeCharacterId == active else { return }
                    pushActionResult(fn: "receiveDiaryResult", reqId: reqId, action: type, ok: true, extra: extra)
                } catch {
                    let errText = (error as? AccountAPIError)?.userFacing ?? "角色日记暂不可用，请稍后重试"
                    if let code = (error as? AccountAPIError)?.code, !code.isEmpty { extra["code"] = code }
                    guard session.resolvedAccountId == account, session.activeCharacterId == active else { return }
                    pushActionResult(fn: "receiveDiaryResult", reqId: reqId, action: type, ok: false, error: errText, extra: extra)
                }
            }
        case "history-search":
            let reqId = message["reqId"] as? String
            let query = message["query"] as? String
            let day = message["day"] as? String
            let from = (message["from"] as? NSNumber)?.doubleValue
            let to = (message["to"] as? NSNumber)?.doubleValue
            let direction = (message["direction"] as? String) ?? "backward"
            let cursor = message["cursor"] as? String
            let limit = (message["limit"] as? Int) ?? 50
            let account = AuthSessionStore.shared.resolvedAccountId
            let active = AuthSessionStore.shared.activeCharacterId
            Task {
                do {
                    let page = try await AuthSessionStore.shared.searchHistory(
                        query: query,
                        day: day,
                        from: from,
                        to: to,
                        direction: direction,
                        cursor: cursor,
                        limit: limit
                    )
                    guard account == AuthSessionStore.shared.resolvedAccountId,
                          active == AuthSessionStore.shared.activeCharacterId else { return }
                    let turns: [[String: Any]] = (page.turns ?? []).map(mapTurnDTO)
                    pushActionResult(fn: "receiveHistorySearchResult", reqId: reqId, action: "history-search", ok: true, extra: [
                        "accountId": account,
                        "characterId": active,
                        "turns": turns,
                        "nextCursor": page.nextCursor ?? "",
                    ])
                } catch {
                    guard account == AuthSessionStore.shared.resolvedAccountId,
                          active == AuthSessionStore.shared.activeCharacterId else { return }
                    let errMsg = (error as? AccountAPIError)?.userFacing ?? "搜索失败，请重试"
                    var extra: [String: Any] = [
                        "accountId": account,
                        "characterId": active,
                    ]
                    if let code = (error as? AccountAPIError)?.code, !code.isEmpty { extra["code"] = code }
                    pushActionResult(fn: "receiveHistorySearchResult", reqId: reqId, action: "history-search", ok: false, error: errMsg, extra: extra)
                }
            }
        case "history-delete":
            let reqId = message["reqId"] as? String
            let account = AuthSessionStore.shared.resolvedAccountId
            let cid = (message["character_id"] as? String) ?? AuthSessionStore.shared.activeCharacterId
            let scope = (message["scope"] as? String) ?? "app_phone"
            let from = (message["from"] as? NSNumber)?.doubleValue
            let to = (message["to"] as? NSNumber)?.doubleValue
            Task {
                // C01: never clear local history optimistically; wait for terminal job receipt & re-read.
                let res = await AimeuSessionBridge.shared.deleteAllHistory(characterId: cid, scope: scope, from: from, to: to)
                var extra: [String: Any] = ["accountId": account, "characterId": cid]
                if let jobId = res.jobId { extra["jobId"] = jobId }
                if res.ok, account == AuthSessionStore.shared.resolvedAccountId, cid == AuthSessionStore.shared.activeCharacterId {
                    await refreshAccountHistory()
                }
                publish()
                pushActionResult(fn: "receiveHistoryDeleteResult", reqId: reqId, action: "history-delete", ok: res.ok, error: res.error, extra: extra)
            }
        case "logout", "switch-account":
            Task { await AuthSessionStore.shared.signOut() }
        case "audio":
            if let id = message["id"] as? String, let side = message["side"] as? String { playAudio(id, side) }
        case "dismiss-pending":
            clearPending(); publish()
        case "text", "talk":
            let rawText = ((message["text"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let stickerId = ((message["sticker_id"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let replyToId = ((message["reply_to_id"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !rawText.isEmpty || !stickerId.isEmpty else { return }
            let text = rawText
            let account = AuthSessionStore.shared.resolvedAccountId
            let idem = (message["idem"] as? String) ?? UUID().uuidString.lowercased()
            if AuthSessionStore.shared.isActiveCharacterReadOnly {
                webView?.evaluateJavaScript("window.pilotTextReadOnly && window.pilotTextReadOnly()", completionHandler: nil)
                pushActionResult(fn: "receiveChatSendResult", reqId: idem, action: "talk", ok: false, error: "手办已解绑，历史仅只读", extra: [
                    "idem": idem, "accountId": account, "characterId": AuthSessionStore.shared.activeCharacterId, "code": "figure_unbound", "retryable": false,
                ])
                return
            }
            guard (message["account_id"] as? String ?? account) == account,
                  (message["character_id"] as? String ?? AuthSessionStore.shared.activeCharacterId) == AuthSessionStore.shared.activeCharacterId else { return }
            // Explicit character_id on every conversation turn — never rely on a server default.
            let characterId = AuthSessionStore.shared.activeCharacterId
            Task {
                do {
                    guard account == AuthSessionStore.shared.resolvedAccountId,
                          characterId == AuthSessionStore.shared.activeCharacterId else { return }
                    let providerKey = AimeuBYOKKeychain.shared.activeProviderKey()
                    let byokCfg = AimeuProviderPolicy.customRouting && providerKey != nil ? AimeuBYOKKeychain.shared.readConfig() : nil
                    let reply = try await AuthSessionStore.shared.talk(text: text, idem: idem, characterId: characterId,
                        providerKey: providerKey,
                        baseUrl: (byokCfg?.baseUrl.isEmpty == false) ? byokCfg?.baseUrl : nil,
                        apiFormat: (byokCfg?.apiFormat.isEmpty == false) ? byokCfg?.apiFormat : nil,
                        model: (byokCfg?.activeModel.isEmpty == false) ? byokCfg?.activeModel : nil,
                        replyToId: replyToId.isEmpty ? nil : replyToId,
                        stickerId: stickerId.isEmpty ? nil : stickerId
                    )
                    guard account == AuthSessionStore.shared.resolvedAccountId,
                          characterId == AuthSessionStore.shared.activeCharacterId else { return }
                    webView?.evaluateJavaScript("window.pilotTextAccepted && window.pilotTextAccepted()", completionHandler: nil)
                    var extra: [String: Any] = [
                        "idem": idem,
                        "accountId": account,
                        "characterId": characterId,
                        "turnId": reply.turnId,
                        "replyText": reply.replyText,
                    ]
                    if let at = reply.at { extra["at"] = at }
                    if let byok = reply.byok { extra["byok"] = byok }
                    if let astSticker = reply.assistantStickerId?.trimmingCharacters(in: .whitespacesAndNewlines), !astSticker.isEmpty {
                        extra["assistantStickerId"] = astSticker
                        extra["assistant_sticker_id"] = astSticker
                    }
                    pushActionResult(fn: "receiveChatSendResult", reqId: idem, action: "talk", ok: true, extra: extra)
                    await refreshAccountHistory()
                } catch {
                    guard account == AuthSessionStore.shared.resolvedAccountId,
                          characterId == AuthSessionStore.shared.activeCharacterId else { return }
                    webView?.evaluateJavaScript("window.pilotTextUnavailable && window.pilotTextUnavailable()", completionHandler: nil)
                    var extra: [String: Any] = [
                        "idem": idem,
                        "accountId": account,
                        "characterId": characterId,
                        "retryable": false,
                    ]
                    var errText = "发送失败，请稍后重试"
                    if let apiErr = error as? AccountAPIError {
                        errText = apiErr.userFacing
                        if case let .http(status, code) = apiErr {
                            extra["httpStatus"] = status
                            if let code { extra["code"] = code }
                            extra["retryable"] = (status == 503 || status == 504 || code == "talk_in_progress" || code == "talk_unavailable")
                            if code == "figure_unbound" {
                                await AuthSessionStore.shared.loadDevices()
                                publish()
                                webView?.evaluateJavaScript("window.pilotTextReadOnly && window.pilotTextReadOnly()", completionHandler: nil)
                            }
                        } else if case .network = apiErr {
                            extra["retryable"] = true
                            extra["code"] = "network"
                        }
                    }
                    pushActionResult(fn: "receiveChatSendResult", reqId: idem, action: "talk", ok: false, error: errText, extra: extra)
                }
            }
        default: break
        }
    }
}

final class PilotAudioDelegate: NSObject, AVAudioPlayerDelegate {
    let finished: (AVAudioPlayer) -> Void
    init(_ finished: @escaping (AVAudioPlayer) -> Void) { self.finished = finished }
    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) { DispatchQueue.main.async { self.finished(player) } }
}

// Default to the verified cel-shaded 2.5D unified stage (`residence.html`).
// Launch with `--legacy-room` to fall back to the previous `index.html` scene.
private enum RoomBuild {
    static let celStage: Bool = !ProcessInfo.processInfo.arguments.contains("--legacy-room")
}

struct LivingRoomPilotView: View {
    @StateObject private var pilot = LivingRoomController()
    @StateObject private var motion = HandheldMotionManager()
    @Environment(\.scenePhase) private var phase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private func syncMotion() {
        guard phase == .active, !reduceMotion, !pilot.showDevice else {
            motion.stop()
            return
        }
        if RoomBuild.celStage {
            motion.startRoom { [weak pilot] in
                pilot?.webView?.window?.windowScene?.interfaceOrientation ?? .portrait
            }
        } else {
            motion.start()
        }
    }

    var body: some View {
        AimeuLivingRoomStageFrame {
            LivingRoomWebView(pilot: pilot)
        }
        .sheet(isPresented: $pilot.showDevice) { NearbyDeviceView(nearby: pilot.nearby) }
        .onAppear {
            motion.onUpdate = { [weak pilot] nx, ny, lift in
                pilot?.pushHandheldTilt(nx: nx, ny: ny, lift: lift)
            }
            pilot.start()
            syncMotion()
        }
        .onDisappear { motion.stop() }
        .onChange(of: reduceMotion) { _ in syncMotion() }
        .onChange(of: pilot.showDevice) { _ in syncMotion() }
        .onChange(of: phase) { value in
            let active = (value == .active)
            pilot.setActive(active)
            syncMotion()
        }
    }
}

final class AimeuStageWebView: WKWebView {
    var onSafeAreaChange: ((UIEdgeInsets) -> Void)?

    private func reportSafeArea() {
        let effective = (safeAreaInsets == .zero ? (window?.safeAreaInsets ?? .zero) : safeAreaInsets)
        onSafeAreaChange?(effective)
    }

    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        reportSafeArea()
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        reportSafeArea()
    }
}

struct LivingRoomWebView: UIViewRepresentable {
    @ObservedObject var pilot: LivingRoomController
    @ObservedObject private var session = AuthSessionStore.shared

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, UIScrollViewDelegate {
        let pilot: LivingRoomController
        weak var webView: WKWebView?
        var loadedCharacterId = ""
        var loadedAccountId = ""
        private var lastKeyboardInset: Int = -1
        private var lastSafeInsetsKey = ""
        private var observers: [NSObjectProtocol] = []

        init(_ pilot: LivingRoomController) { self.pilot = pilot }

        deinit {
            for observer in observers {
                NotificationCenter.default.removeObserver(observer)
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.scheme == "xiaojing",
                  message.frameInfo.request.url?.host == "scene", let body = message.body as? [String: Any] else { return }
            pilot.receive(body)
        }

        func scrollViewDidScroll(_ scrollView: UIScrollView) {
            if scrollView.contentOffset != .zero {
                scrollView.contentOffset = .zero
            }
        }

        func pushSafeAreaInsets(_ insets: UIEdgeInsets, to webView: WKWebView, force: Bool = false) {
            let t = Int(round(max(0, insets.top)))
            let b = Int(round(max(0, insets.bottom)))
            let l = Int(round(max(0, insets.left)))
            let r = Int(round(max(0, insets.right)))
            let key = "\(t),\(b),\(l),\(r)"
            if !force && key == lastSafeInsetsKey { return }
            lastSafeInsetsKey = key
            let js = "(()=>{const s=document.documentElement.style;s.setProperty('--native-top','\(t)px');s.setProperty('--native-bottom','\(b)px');s.setProperty('--native-left','\(l)px');s.setProperty('--native-right','\(r)px');})();"
            webView.evaluateJavaScript(js, completionHandler: nil)
        }

        func installKeyboardObservers(for webView: WKWebView) {
            self.webView = webView
            guard observers.isEmpty else { return }
            let nc = NotificationCenter.default
            let changeObs = nc.addObserver(forName: UIResponder.keyboardWillChangeFrameNotification, object: nil, queue: .main) { [weak self] note in
                Task { @MainActor [weak self] in
                    self?.handleKeyboardNotification(note, hiding: false)
                }
            }
            let hideObs = nc.addObserver(forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main) { [weak self] note in
                Task { @MainActor [weak self] in
                    self?.handleKeyboardNotification(note, hiding: true)
                }
            }
            observers = [changeObs, hideObs]
        }

        @MainActor
        private func handleKeyboardNotification(_ note: Notification, hiding: Bool) {
            guard let webView else { return }
            let rawDur = (note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? NSNumber)?.doubleValue ?? 0.25
            let durMs = max(0, min(450, Int(round(rawDur * 1000.0))))
            let px: Int
            if hiding {
                px = 0
            } else if let endRect = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue,
                      let window = webView.window {
                let webFrameInWindow = webView.convert(webView.bounds, to: window)
                let endInWindow = window.convert(endRect, from: nil)
                let overlap = max(0, webFrameInWindow.maxY - endInWindow.minY)
                px = Int(round(overlap))
            } else {
                px = 0
            }
            let crossingZero = (px == 0) != (lastKeyboardInset == 0)
            if !crossingZero && px == lastKeyboardInset { return }
            lastKeyboardInset = px
            webView.evaluateJavaScript("window.setNativeKeyboardInset && window.setNativeKeyboardInset(\(px), \(durMs));", completionHandler: nil)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            pilot.webView = webView
            pilot.publish()
            let effective = (webView.safeAreaInsets == .zero ? (webView.window?.safeAreaInsets ?? .zero) : webView.safeAreaInsets)
            pushSafeAreaInsets(effective, to: webView, force: true)
            if lastKeyboardInset > 0 {
                webView.evaluateJavaScript("window.setNativeKeyboardInset && window.setNativeKeyboardInset(\(lastKeyboardInset), 0);", completionHandler: nil)
            }
        }
    }

    private func sceneURL() -> URL? {
        var comps = URLComponents(string: RoomBuild.celStage ? "xiaojing://scene/residence.html" : "xiaojing://scene/index.html")
        var items = [
            URLQueryItem(name: "character", value: session.activeCharacterId),
            URLQueryItem(name: "account", value: session.resolvedAccountId),
            URLQueryItem(name: "lang", value: AimeuL10n.isEnglish ? "en" : "zh"),
            URLQueryItem(name: "birth", value: AimeuLocalPreferences.birthDate),
            URLQueryItem(name: "email", value: AimeuLocalPreferences.savedEmail),
            URLQueryItem(name: "name", value: session.userName),
        ]
        if !RoomBuild.celStage {
            items.insert(URLQueryItem(name: "room", value: "legacy"), at: 0)
        }
        comps?.queryItems = items
        return comps?.url
    }

    func makeCoordinator() -> Coordinator { Coordinator(pilot) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(LocalSceneScheme(), forURLScheme: "xiaojing")
        config.userContentController.add(context.coordinator, name: "pilot")
        config.userContentController.addUserScript(WKUserScript(source: "window.nativePilot = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let view = AimeuStageWebView(frame: .zero, configuration: config)
        let stageBg = UIColor(red: 234.0 / 255.0, green: 220.0 / 255.0, blue: 203.0 / 255.0, alpha: 1.0)
        view.navigationDelegate = context.coordinator
        view.isOpaque = true
        view.backgroundColor = stageBg
        view.allowsBackForwardNavigationGestures = false
        view.scrollView.backgroundColor = stageBg
        view.scrollView.isScrollEnabled = false
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.contentInset = .zero
        view.scrollView.scrollIndicatorInsets = .zero
        view.scrollView.delegate = context.coordinator
        view.scrollView.pinchGestureRecognizer?.isEnabled = false
        view.onSafeAreaChange = { [weak coordinator = context.coordinator, weak view] insets in
            guard let coordinator, let view else { return }
            coordinator.pushSafeAreaInsets(insets, to: view)
        }
        context.coordinator.installKeyboardObservers(for: view)
        pilot.webView = view

        if let url = sceneURL() {
            context.coordinator.loadedCharacterId = session.activeCharacterId
            context.coordinator.loadedAccountId = session.resolvedAccountId
            view.load(URLRequest(url: url))
        }
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        // Character switch (meu <-> Xiaojing theme) or account switch reloads the room with the
        // new character_id / account_id (read markers are scoped by both).
        let active = session.activeCharacterId
        let account = session.resolvedAccountId
        guard context.coordinator.loadedCharacterId != active || context.coordinator.loadedAccountId != account,
              let url = sceneURL() else { return }
        context.coordinator.loadedCharacterId = active
        context.coordinator.loadedAccountId = account
        view.load(URLRequest(url: url))
    }
}

final class LocalSceneScheme: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == "scene",
              let root = Bundle.main.resourceURL?.appendingPathComponent("LivingRoomAssets", isDirectory: true) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let relative = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard !relative.isEmpty, !relative.split(separator: "/").contains("..") else {
            task.didFailWithError(URLError(.noPermissionsToReadFile)); return
        }
        let file = root.appendingPathComponent(relative).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let mime: String
        switch file.pathExtension.lowercased() {
        case "html": mime = "text/html"
        case "css": mime = "text/css"
        case "js", "mjs": mime = "text/javascript"
        case "png": mime = "image/png"
        case "jpg", "jpeg": mime = "image/jpeg"
        case "webp": mime = "image/webp"
        case "mp4": mime = "video/mp4"
        case "webm": mime = "video/webm"
        case "svg": mime = "image/svg+xml"
        case "woff2": mime = "font/woff2"
        case "json": mime = "application/json"
        default: mime = "application/octet-stream"
        }
        let response = URLResponse(url: url, mimeType: mime, expectedContentLength: data.count, textEncodingName: nil)
        task.didReceive(response); task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
