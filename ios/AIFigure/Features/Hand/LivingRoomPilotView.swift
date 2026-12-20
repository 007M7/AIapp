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
    private var audioPlayer: AVAudioPlayer?
    private var playingKey = ""
    private var playingState = "idle"
    private var audioRequestID = UUID()
    private var audioPrefetching = false
    private var accountTurns: [[String: Any]]?
    private var accountTurnsCharacterId = ""
    private var accountHistoryCursor: String?
    private var accountHistoryHasOlder = false
    private var audioCacheRoot: URL? {
        guard let root = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        let hash = SHA256.hash(data: Data(device.chatScope.utf8)).map { String(format: "%02x", $0) }.joined()
        let folder = root.appendingPathComponent("ChatAudio", isDirectory: true).appendingPathComponent(hash, isDirectory: true)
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
        let data = try await device.chatAudio(id: id, side: side)
        try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        return file
    }
    private func prefetchAudio() {
        guard device.connected, !audioPrefetching else { return }
        let candidates = history.cache.turns.flatMap { turn -> [(String, String)] in
            var items: [(String, String)] = []
            if (turn.userAudioBytes ?? 0) > 0 { items.append((turn.id, "user")) }
            if (turn.assistantAudioBytes ?? 0) > 0 { items.append((turn.id, "assistant")) }
            return items
        }.filter { pair in guard let file = audioFile(pair.0, pair.1) else { return false }; return !FileManager.default.fileExists(atPath: file.path) }
        guard !candidates.isEmpty else { return }; audioPrefetching = true
        Task {
            defer { audioPrefetching = false }
            for (id, side) in candidates { guard device.connected else { return }; do { _ = try await cacheAudio(id, side) } catch { return } }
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
        return root.appendingPathComponent("living-room-pending-text.json")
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
                guard let self else { return }
                if newValue == AimeuCharacterID.xiaojing {
                    self.device.resume(); self.nearby.resume(); self.history.start(self.device)
                } else {
                    // Switching away from the figure theme: drop BLE/device channels entirely.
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
            self.device.sendVoice(data); self.microphone.ready = nil
        }.store(in: &subscriptions)
        nearby.$gateway.compactMap { $0 }.sink { [weak self] code in
            guard let self, !self.device.connecting,
                  !self.device.connected || self.device.address != code.server else { return }
            Task { await self.device.importCode(code) }
        }.store(in: &subscriptions)
    }

    /// true only when the active character is the Xiaojing figure theme. meu (brand companion)
    /// has no hardware: the controller must not resume BLE, poll a device or request Bluetooth.
    private var figureActive: Bool { AuthSessionStore.shared.activeCharacterId == AimeuCharacterID.xiaojing }

    func start() {
        guard !started else { return }; started = true
        if let file = pendingFile, let data = try? Data(contentsOf: file) { pendingText = try? JSONDecoder().decode(PendingText.self, from: data) }
        if figureActive { device.resume(); nearby.resume(); history.start(device) }
        volumeBridge.configure(device: device, nearby: nearby); volumeBridge.setForeground(true)
        environment.refreshIfNeeded()
        Task { await refreshAccountHistory() }
    }

    func setActive(_ active: Bool) {
        volumeBridge.setForeground(active)
        if active {
            if figureActive { device.resume(); nearby.resume(); history.start(device) }
            environment.refreshIfNeeded()
            Task {
                await AuthSessionStore.shared.refreshUsage()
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

    private func refreshAccountHistory(older: Bool = false) async {
        let active = AuthSessionStore.shared.activeCharacterId
        if older {
            guard accountTurnsCharacterId == active,
                  let cursor = accountHistoryCursor, !cursor.isEmpty else { return }
        }
        let requestCursor = older ? accountHistoryCursor : nil
        guard let page = try? await AuthSessionStore.shared.loadHistory(cursor: requestCursor, limit: 50) else { return }
        // Active character may have changed while the request was in flight; drop stale results.
        guard active == AuthSessionStore.shared.activeCharacterId else { return }
        let mapped = (page.turns ?? []).map { turn -> [String: Any] in
            var dict: [String: Any] = [
                "turn_id": turn.turnId,
                "at": turn.at,
                "user_text": turn.userText,
                "assistant_text": turn.assistantText,
            ]
            if let src = turn.source { dict["source"] = src }
            if let byok = turn.byok { dict["byok"] = byok }
            if let cid = turn.characterId { dict["character_id"] = cid }
            return dict
        }
        if older, let existing = accountTurns, accountTurnsCharacterId == active {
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
        accountTurnsCharacterId = active
        let next = (page.nextCursor ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        accountHistoryCursor = next.isEmpty ? nil : next
        accountHistoryHasOlder = !next.isEmpty
        publish()
    }

    private func scheduleUpdate() { DispatchQueue.main.async { [weak self] in self?.publish() } }

    /// Battery is shown ONLY from a fresh device telemetry receipt (or a server device record that
    /// explicitly carries battery_pct). Otherwise it stays "--" — no fabricated percentage.
    private var batteryText: String {
        if device.connected, device.status?.telemetryFresh == true,
           let pct = device.status?.telemetry?.batteryPercent, pct.isFinite {
            return "\(Int(pct.rounded()))%"
        }
        let session = AuthSessionStore.shared
        let active = session.activeCharacterId
        if let bound = session.devices.first(where: { AimeuCharacterRegistry.resolvedCharacterId(for: $0) == active }),
           bound.online == true, let pct = bound.batteryPct, pct.isFinite {
            return "\(Int(pct.rounded()))%"
        }
        return "--"
    }

    /// Device list for settings: only account receipts (`GET /devices`) plus real live state.
    private func figuresPayload() -> [[String: Any]] {
        let session = AuthSessionStore.shared
        let currentSsid = nearby.status?.ssid ?? ""
        return session.devices.map { d in
            let isCurrent = nearby.connected && d.name == nearby.name
            let cloudOnline = device.connected && device.status?.deviceId == d.deviceId
            var dict: [String: Any] = [
                "id": d.deviceId,
                "name": d.name ?? AimeuCharacterRegistry.displayName(AimeuCharacterRegistry.resolvedCharacterId(for: d) ?? AimeuCharacterRegistry.defaultCharacterId),
                "characterId": AimeuCharacterRegistry.resolvedCharacterId(for: d) ?? "",
                "online": cloudOnline || (nearby.connected && isCurrent),
                "wifiSsid": isCurrent ? currentSsid : "",
                "batteryText": "--",
                "firmware": isCurrent ? (nearby.status?.firmware ?? "") : "",
                "serviceReady": isCurrent ? (nearby.status?.ready ?? false) : (d.serviceReady == true),
            ]
            if isCurrent, device.connected, device.status?.telemetryFresh == true,
               let pct = device.status?.telemetry?.batteryPercent, pct.isFinite {
                dict["battery_pct"] = pct
            } else if let pct = d.batteryPct, pct.isFinite, d.online == true {
                dict["battery_pct"] = pct
            }
            return dict
        }
    }

    private func pairingPayload() -> [String: Any] {
        let found: [[String: Any]] = nearby.devices.map { ["id": $0.id.uuidString, "name": $0.name, "rssi": $0.rssi] }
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
            "message": nearby.message,
        ]
    }

    func publish() {
        volumeBridge.configure(device: device, nearby: nearby)
        prefetchAudio()
        let session = AuthSessionStore.shared
        let active = session.activeCharacterId
        let rows: Any
        if let accountTurns, accountTurnsCharacterId == active {
            rows = accountTurns
        } else {
            // Local cache turns are scoped to the BLE figure chat only; never show them for meu.
            if active == AimeuCharacterID.xiaojing {
                let encoder = JSONEncoder()
                guard let turns = try? encoder.encode(history.cache.turns),
                      let decoded = try? JSONSerialization.jsonObject(with: turns) else { return }
                rows = decoded
            } else {
                rows = []
            }
        }
        if let pending = pendingText, history.cache.turns.contains(where: { turn in
            PendingTextReceipt.matches(turn, text: pending.text, created: pending.created,
                operationID: pending.operationID,
                currentOperationID: device.operation?.kind == "text" ? device.operation?.id : nil)
        }) {
            clearPending(); webView?.evaluateJavaScript("window.pilotTextAccepted && window.pilotTextAccepted()", completionHandler: nil)
        }

        let byokActive = AimeuBYOKKeychain.shared.isEnabled
        var usageDict: [String: Any] = ["byok_active": byokActive]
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
        let figureActiveNow = active == AimeuCharacterID.xiaojing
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
            "unlockedCharacters": session.unlockedCharacters,
            "characterNames": AimeuCharacterRegistry.displayNames,
            "readOnly": session.isActiveCharacterReadOnly,
            "accountId": session.resolvedAccountId,
            "herName": session.herName,
            "userName": session.userName.isEmpty ? AimeuL10n.text("朋友", "Friend") : session.userName,
            "birth": AimeuLocalPreferences.birthDate,
            "usage": usageDict,
            "settings": ["web_search": AimeuLocalPreferences.webSearchEnabled],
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
            "pendingUncertain": device.operation?.status == "unknown" || (!device.message.isEmpty && !device.sending),
            "turns": rows,
            "hasOlder": (accountTurns != nil && accountTurnsCharacterId == active) ? accountHistoryHasOlder : history.cache.hasOlder,
            "historyNote": history.note,
            "pendingText": pendingText?.text ?? "",
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.receivePilotState && window.receivePilotState(\(json))", completionHandler: nil)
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
            if let ssid = message["ssid"] as? String, !ssid.isEmpty,
               let password = message["password"] as? String, nearby.connected {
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
            Task {
                await AuthSessionStore.shared.loadDevices()
                publish()
            }
        case "settings-patch":
            let uName = message["user_name"] as? String
            let hName = message["her_name"] as? String
            let webSearch = message["web_search"] as? Bool
            Task {
                if uName != nil || hName != nil {
                    await AimeuSessionBridge.shared.patchProfile(userName: uName, herName: hName)
                }
                if let webSearch {
                    await AimeuSessionBridge.shared.patchWebSearch(webSearch)
                }
                publish()
            }
        case "byok-save":
            if let key = message["key"] as? String {
                Task {
                    _ = await AimeuSessionBridge.shared.validateAndSaveBYOK(key)
                    publish()
                }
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
        case "history-delete":
            let cid = (message["character_id"] as? String) ?? AuthSessionStore.shared.activeCharacterId
            Task {
                await AimeuSessionBridge.shared.deleteAllHistory(characterId: cid)
                if cid == AuthSessionStore.shared.activeCharacterId {
                    accountTurns = []
                    accountHistoryCursor = nil
                    accountHistoryHasOlder = false
                }
                publish()
            }
        case "confirm-code":
            Task { await AimeuSessionBridge.shared.sendResetCode() }
        case "reset-relationship":
            if let code = message["code"] as? String {
                Task { await AimeuSessionBridge.shared.resetRelationship(code: code) }
            }
        case "logout", "switch-account":
            Task { await AuthSessionStore.shared.signOut() }
        case "audio":
            if let id = message["id"] as? String, let side = message["side"] as? String { playAudio(id, side) }
        case "dismiss-pending":
            clearPending(); publish()
        case "text", "talk":
            guard let text = (message["text"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return }
            if AuthSessionStore.shared.isActiveCharacterReadOnly {
                webView?.evaluateJavaScript("window.pilotTextReadOnly && window.pilotTextReadOnly()", completionHandler: nil)
                return
            }
            let idem = (message["idem"] as? String) ?? UUID().uuidString.lowercased()
            let providerKey = AimeuBYOKKeychain.shared.activeProviderKey()
            // Explicit character_id on every conversation turn — never rely on a server default.
            let characterId = AuthSessionStore.shared.activeCharacterId
            Task {
                do {
                    _ = try await AuthSessionStore.shared.talk(text: text, idem: idem, characterId: characterId, providerKey: providerKey)
                    guard characterId == AuthSessionStore.shared.activeCharacterId else { return }
                    webView?.evaluateJavaScript("window.pilotTextAccepted && window.pilotTextAccepted()", completionHandler: nil)
                    await refreshAccountHistory()
                } catch {
                    guard characterId == AuthSessionStore.shared.activeCharacterId else { return }
                    webView?.evaluateJavaScript("window.pilotTextUnavailable && window.pilotTextUnavailable()", completionHandler: nil)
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

struct LivingRoomWebView: UIViewRepresentable {
    @ObservedObject var pilot: LivingRoomController
    @ObservedObject private var session = AuthSessionStore.shared

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        let pilot: LivingRoomController
        var loadedCharacterId = ""
        var loadedAccountId = ""
        init(_ pilot: LivingRoomController) { self.pilot = pilot }
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.scheme == "xiaojing",
                  message.frameInfo.request.url?.host == "scene", let body = message.body as? [String: Any] else { return }
            pilot.receive(body)
        }
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { pilot.webView = webView; pilot.publish() }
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
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator; view.isOpaque = false; view.scrollView.isScrollEnabled = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.contentInset = .zero
        view.scrollView.pinchGestureRecognizer?.isEnabled = false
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
