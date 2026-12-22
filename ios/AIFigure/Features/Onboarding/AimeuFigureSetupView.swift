import SwiftUI

// MARK: - S4: Branch Selection (Have Figure -> S5 Pairing | No Figure -> Direct S6 Living Room)

struct AimeuFigureChoiceView: View {
    let onBack: () -> Void
    let onHaveFigure: () -> Void
    let onNoFigure: () -> Void

    var body: some View {
        AimeuSetupStageScaffold { metrics in
            HStack {
                Button {
                    AimeuHaptics.tap(.light)
                    onBack()
                } label: {
                    Text(AimeuL10n.text("‹ 返回", "‹ Back"))
                        .font(AimeuTypography.footnote(metrics.font(13.5)).weight(.semibold))
                        .foregroundStyle(Color(hex: 0x1F4F93))
                        .padding(.horizontal, metrics.font(14))
                        .padding(.vertical, metrics.font(7))
                        .background(.ultraThinMaterial, in: Capsule())
                        .overlay(Capsule().strokeBorder(Color.white.opacity(0.85), lineWidth: 1))
                }
                Spacer()
            }
        } bodyContent: { metrics in
            let isTwoColumnCards = metrics.formFactor == .foldableSquare || metrics.formFactor == .tabletLandscape
            let isTabletPortrait = metrics.formFactor == .tabletPortrait
            let heroSize: CGFloat = metrics.formFactor.isPhone
                ? metrics.scaled(112)
                : (isTabletPortrait ? 184 : min(metrics.size.height * 0.195, 172))

            VStack(spacing: isTwoColumnCards ? 20 : metrics.scaled(22)) {
                Spacer(minLength: 4)

                AimeuBundleImage(filename: "aimeu-icon-1024.png", contentMode: .fit)
                    .frame(width: heroSize, height: heroSize)
                    .clipShape(RoundedRectangle(cornerRadius: heroSize * 0.24, style: .continuous))
                    .shadow(color: AimeuPalette.brandBlue.opacity(0.24), radius: 22, x: 0, y: 12)

                Spacer(minLength: 4)

                if isTwoColumnCards {
                    HStack(spacing: metrics.scaled(18)) {
                        verticalShowcaseCard(
                            metrics: metrics,
                            imageName: "xiaojing-s5-fists-hd.png",
                            title: AimeuL10n.text("我有小鲸手办", "I have a Xiaojing figure"),
                            subtitle: AimeuL10n.text("配对连接", "Pair now"),
                            action: onHaveFigure
                        )

                        verticalShowcaseCard(
                            metrics: metrics,
                            imageName: "meu-body-clean.png",
                            title: AimeuL10n.text("暂时没有手办", "Not yet"),
                            subtitle: AimeuL10n.text("先和 meu 聊天", "Chat with meu first"),
                            action: onNoFigure
                        )
                    }
                } else {
                    VStack(spacing: isTabletPortrait ? 20 : metrics.scaled(14)) {
                        choiceCard(
                            metrics: metrics,
                            isTabletPortrait: isTabletPortrait,
                            imageName: "xiaojing-s5-fists-hd.png",
                            title: AimeuL10n.text("我有小鲸手办", "I have a Xiaojing figure"),
                            subtitle: AimeuL10n.text("配对连接", "Pair now"),
                            action: onHaveFigure
                        )

                        choiceCard(
                            metrics: metrics,
                            isTabletPortrait: isTabletPortrait,
                            imageName: "meu-body-clean.png",
                            title: AimeuL10n.text("暂时没有手办", "Not yet"),
                            subtitle: AimeuL10n.text("先和 meu 聊天", "Chat with meu first"),
                            action: onNoFigure
                        )
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func verticalShowcaseCard(metrics: AimeuAdaptiveMetrics, imageName: String, title: String, subtitle: String, action: @escaping () -> Void) -> some View {
        let t = metrics.typeScale
        let iconSize = min(max(metrics.size.height * 0.155, 102), 136)

        return Button {
            AimeuHaptics.tap(.light)
            action()
        } label: {
            VStack(spacing: 14 * t) {
                AimeuBundleImage(filename: imageName, contentMode: .fit)
                    .frame(width: iconSize, height: iconSize)
                    .clipShape(RoundedRectangle(cornerRadius: iconSize * 0.25, style: .continuous))

                VStack(spacing: 4 * t) {
                    Text(title)
                        .font(AimeuTypography.headline(18 * t))
                        .foregroundStyle(AimeuPalette.ink)
                    Text(subtitle)
                        .font(AimeuTypography.footnote(13.5 * t))
                        .foregroundStyle(AimeuPalette.mutedInk)
                }

                Image(systemName: "chevron.right")
                    .font(AimeuTypography.footnote(13 * t).weight(.semibold))
                    .foregroundStyle(AimeuPalette.brandBlue)
                    .frame(width: 34 * t, height: 34 * t)
                    .background(Circle().fill(AimeuPalette.brandBlue.opacity(0.08)))
            }
            .frame(maxWidth: .infinity)
            .frame(minHeight: min(max(metrics.size.height * 0.41, 260), 348))
            .padding(.horizontal, 20 * t)
            .padding(.vertical, 24 * t)
            .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 26 * t, style: .continuous))
            .background(Color.white.opacity(0.76), in: RoundedRectangle(cornerRadius: 26 * t, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 26 * t, style: .continuous)
                    .strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1)
            )
            .shadow(color: Color(hex: 0x0F2344).opacity(0.06), radius: 22, x: 0, y: 10)
        }
        .buttonStyle(.plain)
    }

    private func choiceCard(metrics: AimeuAdaptiveMetrics, isTabletPortrait: Bool, imageName: String, title: String, subtitle: String, action: @escaping () -> Void) -> some View {
        let t = metrics.typeScale
        let iconSize: CGFloat = isTabletPortrait ? 112 : metrics.scaled(58)

        return Button {
            AimeuHaptics.tap(.light)
            action()
        } label: {
            HStack(spacing: (isTabletPortrait ? 22 : 16) * t) {
                AimeuBundleImage(filename: imageName, contentMode: .fit)
                    .frame(width: iconSize, height: iconSize)
                    .clipShape(RoundedRectangle(cornerRadius: iconSize * 0.24, style: .continuous))

                VStack(alignment: .leading, spacing: 5 * t) {
                    Text(title)
                        .font(AimeuTypography.headline((isTabletPortrait ? 21 : 16.5) * (isTabletPortrait ? 1 : t)))
                        .foregroundStyle(AimeuPalette.ink)
                    Text(subtitle)
                        .font(AimeuTypography.footnote((isTabletPortrait ? 15 : 13) * (isTabletPortrait ? 1 : t)))
                        .foregroundStyle(AimeuPalette.mutedInk)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(AimeuTypography.footnote(14 * t).weight(.semibold))
                    .foregroundStyle(isTabletPortrait ? AimeuPalette.brandBlue : AimeuPalette.mutedInk)
                    .frame(width: isTabletPortrait ? 40 : 20, height: isTabletPortrait ? 40 : 20)
                    .background(
                        Circle().fill(isTabletPortrait ? AimeuPalette.brandBlue.opacity(0.08) : Color.clear)
                    )
            }
            .padding(.horizontal, isTabletPortrait ? 28 : 18 * t)
            .padding(.vertical, isTabletPortrait ? 26 : 16 * t)
            .frame(minHeight: isTabletPortrait ? 196 : nil)
            .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: (isTabletPortrait ? 28 : 22 * t), style: .continuous))
            .background(Color.white.opacity(0.76), in: RoundedRectangle(cornerRadius: (isTabletPortrait ? 28 : 22 * t), style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: (isTabletPortrait ? 28 : 22 * t), style: .continuous)
                    .strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1)
            )
            .shadow(color: Color(hex: 0x0F2344).opacity(0.06), radius: 18, x: 0, y: 8)
        }
        .buttonStyle(.plain)
    }
}

// MARK: - S5: Minimal 3-Step Pairing (Press Head Once -> Pick Nearby Wi-Fi -> Ready)

struct AimeuFigurePairingView: View {
    @ObservedObject var nearby: NearbyDeviceStore
    @ObservedObject private var session = AuthSessionStore.shared
    let onBackToChoice: () -> Void
    let onEnterLivingRoom: () -> Void

    @State private var step = 1
    @State private var wifiSSID = ""
    @State private var wifiPassword = ""
    @State private var statusTip = ""
    @State private var pairingError = ""
    @State private var wifiSubmitting = false
    @State private var wifiRequestedSSID = ""
    @State private var didAutoConnect = false

    var body: some View {
        AimeuSetupStageScaffold { metrics in
            let t = metrics.typeScale
            VStack(spacing: 14 * t) {
                HStack {
                    Button {
                        AimeuHaptics.tap(.light)
                        if step == 1 { onBackToChoice() }
                        else if step == 2 { step = 1 }
                        else { step = 2 }
                    } label: {
                        Text(AimeuL10n.text("‹ 上一步", "‹ Back"))
                            .font(AimeuTypography.footnote(13.5 * t).weight(.semibold))
                            .foregroundStyle(Color(hex: 0x1F4F93))
                            .padding(.horizontal, 14 * t)
                            .padding(.vertical, 7 * t)
                            .background(.ultraThinMaterial, in: Capsule())
                            .overlay(Capsule().strokeBorder(Color.white.opacity(0.85), lineWidth: 1))
                    }
                    Spacer()
                    Text("\(step) / 3")
                        .font(AimeuTypography.caption(12 * t).monospacedDigit())
                        .foregroundStyle(AimeuPalette.mutedInk)
                }

                // 3-segment capsule step indicator
                HStack(spacing: 6 * t) {
                    ForEach(1...3, id: \.self) { idx in
                        Capsule()
                            .fill(idx <= step ? AimeuPalette.brandBlue : AimeuPalette.hairline)
                            .frame(height: 4.5 * t)
                    }
                }
            }
        } bodyContent: { metrics in
            Group {
                if step == 1 {
                    stepOneView(metrics: metrics)
                } else if step == 2 {
                    stepTwoView(metrics: metrics)
                } else {
                    stepThreeView(metrics: metrics)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .onAppear {
            if !nearby.connected && !nearby.connecting {
                nearby.scan()
            }
            if wifiSSID.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
               let current = nearby.status?.ssid, !current.isEmpty {
                wifiSSID = current
            }
        }
        .onChange(of: nearby.devices.count) { _ in
            // Real BLE discovery only: connect to a device the phone actually saw, once.
            guard !didAutoConnect, !nearby.connected, !nearby.connecting,
                  let first = nearby.devices.first else { return }
            didAutoConnect = true
            nearby.connect(first)
        }
        .onChange(of: wifiReceiptKey) { _ in
            advanceIfWifiReady()
        }
        .onChange(of: nearby.working) { working in
            guard !working, wifiSubmitting, !wifiConfirmed else { return }
            wifiSubmitting = false
            statusTip = nearby.message.isEmpty
                ? AimeuL10n.text("未收到设备联网回执，请检查网络后重试", "No network receipt from the device — check the network and retry")
                : nearby.message
        }
        .onChange(of: step) { newStep in
            if newStep == 3 {
                Task { await refreshBindingStatus() }
            }
        }
        .task {
            await AuthSessionStore.shared.loadDevices()
        }
    }

    private var hasDiscoveredFigure: Bool {
        nearby.connected || !nearby.devices.isEmpty
    }

    /// Changes whenever the device reports a different Wi-Fi receipt, so SwiftUI re-evaluates.
    private var wifiReceiptKey: String {
        let s = nearby.status
        return "\(s?.wifi ?? false)|\(s?.ready ?? false)|\(s?.ssid ?? "")|\(wifiRequestedSSID)"
    }

    private var wifiConfirmed: Bool {
        guard let s = nearby.status, s.wifi, s.ready else { return false }
        if wifiRequestedSSID.isEmpty { return true }
        return s.ssid == wifiRequestedSSID
    }

    private func advanceIfWifiReady() {
        guard wifiSubmitting || step == 2 else { return }
        guard nearby.connected, wifiConfirmed else { return }
        // Only a real `wifi && ready` status receipt (with the SSID we asked for) advances the flow.
        wifiSubmitting = false
        statusTip = ""
        AimeuHaptics.success()
        step = 3
    }

    private func refreshBindingStatus(requestCode: Bool = false) async {
        await session.loadDevices()
        let bound = session.devices.contains {
            AimeuCharacterRegistry.resolvedCharacterId(for: $0) == AimeuCharacterID.xiaojing
        }
        guard !bound else { pairingError = ""; return }
        if requestCode || session.pairingCode == nil {
            do {
                _ = try await session.startPairing()
                pairingError = ""
            } catch {
                pairingError = (error as? AccountAPIError)?.userFacing ?? "获取配对码失败，请重试"
            }
        }
    }

    private func stepOneView(metrics: AimeuAdaptiveMetrics) -> some View {
        let t = metrics.typeScale
        let radarCoreSize: CGFloat = metrics.usesSplitEditorial
            ? 176
            : (metrics.formFactor.isPhone ? metrics.scaled(124) : min(max(metrics.size.height * 0.195, 138), 192))

        if metrics.usesSplitEditorial {
            return AnyView(
                HStack(spacing: 52) {
                    VStack(spacing: 12 * t) {
                        radarBadge(coreSize: radarCoreSize)
                        Text(AimeuL10n.text("按一下小鲸的头部", "Press Xiaojing's head once"))
                            .font(AimeuTypography.title(23 * t))
                            .foregroundStyle(AimeuPalette.ink)
                            .multilineTextAlignment(.center)
                        Text(AimeuL10n.text("听到提示音后点下一步", "Tap Next after the chime"))
                            .font(AimeuTypography.footnote(14 * t))
                            .foregroundStyle(AimeuPalette.mutedInk)
                    }
                    .frame(maxWidth: .infinity)

                    VStack(spacing: 16 * t) {
                        bleStatusCard(metrics: metrics)
                        Button(AimeuL10n.text("下一步", "Next")) {
                            guard nearby.connected else {
                                if let first = nearby.devices.first, !nearby.connecting { nearby.connect(first) }
                                return
                            }
                            statusTip = ""
                            step = ((nearby.status?.wifi ?? false) && (nearby.status?.ready ?? false)) ? 3 : 2
                        }
                        .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                        .disabled(!nearby.connected)

                        Button(AimeuL10n.text("进入客厅", "Enter Living Room")) {
                            onEnterLivingRoom()
                        }
                        .buttonStyle(AimeuSubtleLinkStyle())
                    }
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 44)
                .padding(.vertical, 32)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 32, style: .continuous))
                .background(Color.white.opacity(0.62), in: RoundedRectangle(cornerRadius: 32, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 32, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))
            )
        }

        return AnyView(
            VStack(spacing: metrics.scaled(14)) {
                Spacer(minLength: 4)
                radarBadge(coreSize: radarCoreSize)
                Spacer(minLength: 4)

                Text(AimeuL10n.text("按一下小鲸的头部", "Press Xiaojing's head once"))
                    .font(AimeuTypography.title(23 * t))
                    .foregroundStyle(AimeuPalette.ink)
                    .multilineTextAlignment(.center)

                Text(AimeuL10n.text("听到提示音后点下一步", "Tap Next after the chime"))
                    .font(AimeuTypography.footnote(14 * t))
                    .foregroundStyle(AimeuPalette.mutedInk)

                bleStatusCard(metrics: metrics)

                Spacer(minLength: 6)

                Button(AimeuL10n.text("下一步", "Next")) {
                    guard nearby.connected else {
                        if let first = nearby.devices.first, !nearby.connecting { nearby.connect(first) }
                        return
                    }
                    statusTip = ""
                    step = ((nearby.status?.wifi ?? false) && (nearby.status?.ready ?? false)) ? 3 : 2
                }
                .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                .disabled(!nearby.connected)

                Button(AimeuL10n.text("进入客厅", "Enter Living Room")) {
                    onEnterLivingRoom()
                }
                .buttonStyle(AimeuSubtleLinkStyle())
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        )
    }

    private func radarBadge(coreSize: CGFloat) -> some View {
        ZStack {
            Circle()
                .fill(
                    RadialGradient(
                        colors: [
                            (hasDiscoveredFigure ? AimeuPalette.mintReady : AimeuPalette.brandBlueBright).opacity(0.16),
                            (hasDiscoveredFigure ? AimeuPalette.mintReady : AimeuPalette.brandBlueBright).opacity(0.03),
                            .clear
                        ],
                        center: .center,
                        startRadius: 16,
                        endRadius: coreSize * 0.72
                    )
                )
                .frame(width: coreSize * 1.4, height: coreSize * 1.4)

            AimeuBundleImage(filename: "xiaojing-s5-fists-hd.png", contentMode: .fit)
                .frame(width: coreSize, height: coreSize)
                .shadow(color: Color(hex: 0x2A5888).opacity(0.14), radius: 18, x: 0, y: 10)
        }
    }

    private func bleStatusCard(metrics: AimeuAdaptiveMetrics) -> some View {
        let t = metrics.typeScale
        return Button {
            // Tap: connect to a really discovered figure, or start a real BLE scan. Never fakes discovery.
            if nearby.connected { return }
            if let first = nearby.devices.first {
                if !nearby.connecting { nearby.connect(first) }
            } else if !nearby.scanning {
                nearby.scan()
            }
        } label: {
            HStack {
                Text(
                    nearby.connected
                    ? nearby.name
                    : (!nearby.devices.isEmpty
                       ? nearby.devices[0].name
                       : (nearby.connecting
                          ? AimeuL10n.text("正在连接…", "Connecting…")
                          : (nearby.scanning
                             ? AimeuL10n.text("正在搜寻小鲸…", "Looking for Xiaojing…")
                             : AimeuL10n.text("搜索附近的手办", "Search for nearby figure"))))
                )
                .font(AimeuTypography.headline(15 * t))
                .foregroundStyle(AimeuPalette.ink)

                Spacer()

                Text(
                    nearby.connected
                    ? AimeuL10n.text("已连接", "Connected")
                    : (nearby.connecting
                       ? AimeuL10n.text("连接中", "Connecting")
                       : (hasDiscoveredFigure ? AimeuL10n.text("已发现", "Found") : AimeuL10n.text("待搜索", "Tap to scan")))
                )
                .font(AimeuTypography.caption(12 * t))
                .foregroundStyle(hasDiscoveredFigure ? AimeuPalette.mintReady : AimeuPalette.secondaryInk)
                .padding(.horizontal, 10 * t)
                .padding(.vertical, 5 * t)
                .background(Capsule().fill(hasDiscoveredFigure ? Color(hex: 0xE5F7EF) : Color(hex: 0xEEF4FB)))
            }
            .padding(.horizontal, 18 * t)
            .padding(.vertical, 16 * t)
            .background(RoundedRectangle(cornerRadius: 20 * t, style: .continuous).fill(Color.white.opacity(0.88)))
            .overlay(RoundedRectangle(cornerRadius: 20 * t, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))
            .shadow(color: Color(hex: 0x0F2344).opacity(0.06), radius: 16, x: 0, y: 6)
        }
        .buttonStyle(.plain)
    }

    private func stepTwoView(metrics: AimeuAdaptiveMetrics) -> some View {
        let t = metrics.typeScale
        if metrics.usesSplitEditorial {
            return AnyView(
                HStack(alignment: .center, spacing: 52) {
                    VStack(alignment: .leading, spacing: 14 * t) {
                        Text(AimeuL10n.text("填写家中 Wi-Fi", "Enter your Wi-Fi"))
                            .font(AimeuTypography.title(23 * t))
                            .foregroundStyle(AimeuPalette.ink)
                        Text(AimeuL10n.text("固件暂不支持扫描 Wi-Fi 列表，请手动输入 2.4GHz 网络名称", "The firmware cannot scan Wi-Fi yet — type your 2.4GHz SSID"))
                            .font(AimeuTypography.footnote(14 * t))
                            .foregroundStyle(AimeuPalette.mutedInk)

                        wifiSSIDSection(t: t)
                    }
                    .frame(maxWidth: .infinity)

                    VStack(alignment: .leading, spacing: 18 * t) {
                        AimeuFieldContainer(label: AimeuL10n.text("密码", "Password"), scale: t) {
                            SecureField(AimeuL10n.text("输入网络密码", "Enter Wi-Fi password"), text: $wifiPassword)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                        }

                        wifiFeedbackText(t: t)

                        Button(wifiSubmitting || nearby.working ? AimeuL10n.text("等待设备回执…", "Waiting for device…") : AimeuL10n.text("连接", "Connect")) {
                            submitWifi()
                        }
                        .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                        .disabled(nearby.working || wifiSubmitting)
                    }
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 44)
                .padding(.vertical, 32)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 32, style: .continuous))
                .background(Color.white.opacity(0.62), in: RoundedRectangle(cornerRadius: 32, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 32, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))
            )
        }

        return AnyView(
            VStack(alignment: .leading, spacing: 14 * t) {
                VStack(alignment: .center, spacing: 6 * t) {
                    Text(AimeuL10n.text("填写家中 Wi-Fi", "Enter your Wi-Fi"))
                        .font(AimeuTypography.title(23 * t))
                        .foregroundStyle(AimeuPalette.ink)
                    Text(AimeuL10n.text("固件暂不支持扫描 Wi-Fi 列表，请手动输入 2.4GHz 网络名称", "The firmware cannot scan Wi-Fi yet — type your 2.4GHz SSID"))
                        .font(AimeuTypography.footnote(14 * t))
                        .foregroundStyle(AimeuPalette.mutedInk)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity)

                wifiSSIDSection(t: t)

                AimeuFieldContainer(label: AimeuL10n.text("密码", "Password"), scale: t) {
                    SecureField(AimeuL10n.text("输入网络密码", "Enter Wi-Fi password"), text: $wifiPassword)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }

                wifiFeedbackText(t: t)

                Spacer(minLength: 8)

                Button(wifiSubmitting || nearby.working ? AimeuL10n.text("等待设备回执…", "Waiting for device…") : AimeuL10n.text("连接", "Connect")) {
                    submitWifi()
                }
                .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                .disabled(nearby.working || wifiSubmitting)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        )
    }

    private func wifiSSIDSection(t: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 10 * t) {
            AimeuFieldContainer(label: AimeuL10n.text("Wi-Fi 名称（SSID）", "Wi-Fi name (SSID)"), scale: t) {
                TextField(AimeuL10n.text("输入 2.4GHz 网络名称", "Enter 2.4GHz network name"), text: $wifiSSID)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .disabled(wifiSubmitting)
            }
            if let current = nearby.status?.ssid, !current.isEmpty {
                HStack(spacing: 8 * t) {
                    Image(systemName: (nearby.status?.wifi ?? false) ? "wifi" : "wifi.slash")
                        .font(.system(size: 12 * t))
                    Text(
                        (nearby.status?.wifi ?? false)
                        ? AimeuL10n.text("设备当前已连：\(current)", "Device is on: \(current)")
                        : AimeuL10n.text("设备当前记录的网络：\(current)", "Last known network: \(current)")
                    )
                    .font(AimeuTypography.caption(12.5 * t))
                    Spacer()
                    if wifiSSID != current {
                        Button(AimeuL10n.text("使用当前网络", "Use current")) {
                            wifiSSID = current
                        }
                        .font(AimeuTypography.caption(12 * t))
                        .foregroundStyle(AimeuPalette.brandBlue)
                    }
                }
                .foregroundStyle(AimeuPalette.secondaryInk)
                .padding(.horizontal, 14 * t)
                .padding(.vertical, 10 * t)
                .background(RoundedRectangle(cornerRadius: 14 * t, style: .continuous).fill(Color.white.opacity(0.82)))
                .overlay(RoundedRectangle(cornerRadius: 14 * t, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))
            }
            if !nearby.connected {
                Text(AimeuL10n.text("蓝牙未连接：请先回到上一步连接手办。", "Bluetooth is not connected — go back and connect the figure first."))
                    .font(AimeuTypography.caption(12.5 * t))
                    .foregroundStyle(AimeuPalette.danger)
            }
        }
    }

    @ViewBuilder
    private func wifiFeedbackText(t: CGFloat) -> some View {
        if wifiSubmitting {
            Text(AimeuL10n.text("已发送到设备，等待联网回执…", "Sent to the device — waiting for its network receipt…"))
                .font(AimeuTypography.footnote(13 * t))
                .foregroundStyle(AimeuPalette.secondaryInk)
        } else if !statusTip.isEmpty || !nearby.message.isEmpty {
            Text(!statusTip.isEmpty ? statusTip : nearby.message)
                .font(AimeuTypography.footnote(13 * t))
                .foregroundStyle(AimeuPalette.danger)
        }
    }

    private func stepThreeView(metrics: AimeuAdaptiveMetrics) -> some View {
        let t = metrics.typeScale
        let badgeSize: CGFloat = metrics.usesSplitEditorial
            ? 176
            : (metrics.formFactor.isPhone ? metrics.scaled(114) : min(max(metrics.size.height * 0.195, 138), 192))

        let bleOk = nearby.connected
        let wifiOk = wifiConfirmed
        let boundCount = session.devices.filter {
            AimeuCharacterRegistry.resolvedCharacterId(for: $0) == AimeuCharacterID.xiaojing
        }.count
        let boundOk = boundCount > 0
        let voiceOk = (nearby.status?.ready ?? false) && (nearby.status?.wifi ?? false)
        let allOk = bleOk && wifiOk && boundOk && voiceOk

        let content = VStack(spacing: metrics.scaled(16)) {
            Spacer(minLength: 8)

            ZStack(alignment: .bottomTrailing) {
                AimeuBundleImage(filename: "dock-avatar-2.png", contentMode: .fill)
                    .frame(width: badgeSize, height: badgeSize)
                    .clipShape(Circle())
                    .overlay(Circle().strokeBorder(Color.white, lineWidth: 3))
                    .shadow(color: Color(hex: 0x295A7A).opacity(0.20), radius: 18, x: 0, y: 10)

                Image(systemName: allOk ? "checkmark" : "ellipsis")
                    .font(.system(size: 14 * t, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: badgeSize * 0.27, height: badgeSize * 0.27)
                    .background(Circle().fill(Color(hex: allOk ? 0x34B97C : 0x7C93B0)))
                    .overlay(Circle().strokeBorder(Color.white, lineWidth: 2.5))
            }

            Text(allOk
                 ? AimeuL10n.text("小鲸已就绪", "Xiaojing is ready")
                 : AimeuL10n.text("正在确认连接状态", "Checking connection"))
                .font(AimeuTypography.title(23 * t))
                .foregroundStyle(AimeuPalette.ink)

            Text(AimeuL10n.text("已确认的项目会显示为绿色", "Confirmed steps are shown in green"))
                .font(AimeuTypography.footnote(14 * t))
                .foregroundStyle(AimeuPalette.mutedInk)
                .multilineTextAlignment(.center)

            VStack(spacing: 8 * t) {
                receiptRow(t: t, title: AimeuL10n.text("蓝牙连接", "Bluetooth"), ok: bleOk,
                           detail: bleOk ? nearby.name : (nearby.connecting ? AimeuL10n.text("连接中…", "Connecting…") : AimeuL10n.text("未连接", "Disconnected")))
                receiptRow(t: t, title: AimeuL10n.text("设备联网", "Wi-Fi"),
                           ok: wifiOk,
                           detail: wifiOk
                           ? "\(nearby.status?.ssid ?? wifiRequestedSSID) · \(AimeuL10n.text("已联网", "online"))"
                           : (wifiSubmitting ? AimeuL10n.text("连接中…", "Connecting…") : AimeuL10n.text("未连接", "Not connected")))
                receiptRow(t: t, title: AimeuL10n.text("语音服务", "Voice service"), ok: voiceOk,
                           detail: voiceOk ? AimeuL10n.text("已就绪", "Ready") : AimeuL10n.text("连接中", "Pending"))
                receiptRow(t: t, title: AimeuL10n.text("账号绑定", "Account binding"), ok: boundOk,
                           detail: boundOk
                           ? AimeuL10n.text("已绑定 \(boundCount) 台", "\(boundCount) bound")
                           : (session.pairingCode.map { AimeuL10n.text("配对码：\($0.code)", "Pairing code: \($0.code)") }
                              ?? AimeuL10n.text("同步中", "Syncing")))
            }
            .padding(.horizontal, 16 * t)
            .padding(.vertical, 12 * t)
            .background(RoundedRectangle(cornerRadius: 18 * t, style: .continuous).fill(Color.white.opacity(0.86)))
            .overlay(RoundedRectangle(cornerRadius: 18 * t, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))

            if !boundOk, !pairingError.isEmpty {
                Text(pairingError)
                    .font(AimeuTypography.caption(12.5 * t))
                    .foregroundStyle(AimeuPalette.danger)
                    .multilineTextAlignment(.center)
            }

            if !statusTip.isEmpty || (!nearby.message.isEmpty && !allOk) {
                Text(!statusTip.isEmpty ? statusTip : nearby.message)
                    .font(AimeuTypography.footnote(13 * t))
                    .foregroundStyle(AimeuPalette.danger)
                    .multilineTextAlignment(.center)
            }

            Spacer(minLength: 8)

            if !allOk {
                Button(AimeuL10n.text("重试当前步骤", "Retry Current Step")) {
                    if !bleOk {
                        step = 1
                    } else if !wifiOk {
                        step = 2
                    } else if !boundOk {
                        Task { await refreshBindingStatus(requestCode: true) }
                    } else if !voiceOk {
                        Task { await nearby.refresh() }
                    }
                }
                .buttonStyle(AimeuSubtleLinkStyle())
            }

            Button(AimeuL10n.text("进入客厅", "Enter Living Room")) {
                if allOk { AimeuHaptics.success() }
                onEnterLivingRoom()
            }
            .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
            .frame(maxWidth: metrics.usesSplitEditorial ? 440 : .infinity)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)

        if metrics.usesSplitEditorial {
            return AnyView(
                content
                    .padding(.horizontal, 44)
                    .padding(.vertical, 32)
                    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 32, style: .continuous))
                    .background(Color.white.opacity(0.62), in: RoundedRectangle(cornerRadius: 32, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 32, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))
            )
        }
        return AnyView(content)
    }

    private func receiptRow(t: CGFloat, title: String, ok: Bool, detail: String) -> some View {
        HStack(spacing: 10 * t) {
            Image(systemName: ok ? "checkmark.circle.fill" : "circle.dotted")
                .font(.system(size: 16 * t))
                .foregroundStyle(ok ? Color(hex: 0x34B97C) : AimeuPalette.mutedInk)
            VStack(alignment: .leading, spacing: 1 * t) {
                Text(title)
                    .font(AimeuTypography.caption(12.5 * t).weight(.semibold))
                    .foregroundStyle(AimeuPalette.ink)
                Text(detail)
                    .font(AimeuTypography.caption(12 * t))
                    .foregroundStyle(AimeuPalette.mutedInk)
            }
            Spacer(minLength: 0)
        }
    }

    private func submitWifi() {
        let targetSsid = wifiSSID.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !targetSsid.isEmpty else {
            statusTip = AimeuL10n.text("请输入 Wi-Fi 名称（SSID）", "Please enter the Wi-Fi SSID")
            return
        }
        guard nearby.connected else {
            statusTip = AimeuL10n.text("蓝牙未连接，请返回上一步连接手办", "Bluetooth is not connected — go back and connect the figure")
            return
        }
        guard !wifiPassword.isEmpty else {
            statusTip = AimeuL10n.text("请输入网络密码", "Please enter the Wi-Fi password")
            return
        }
        statusTip = ""
        wifiRequestedSSID = targetSsid
        wifiSubmitting = true
        // Real BLE `wifi` command; step 3 is entered only after a `wifi && ready` status receipt.
        nearby.command("wifi", fields: ["s": targetSsid, "p": wifiPassword])
    }
}
