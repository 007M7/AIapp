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
                            imageName: "xiaojing-s4-welcome-hd.png",
                            title: AimeuL10n.text("暂时没有手办", "Not yet"),
                            subtitle: AimeuL10n.text("进入客厅", "Enter Living Room"),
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
                            imageName: "xiaojing-s4-welcome-hd.png",
                            title: AimeuL10n.text("暂时没有手办", "Not yet"),
                            subtitle: AimeuL10n.text("进入客厅", "Enter Living Room"),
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
    let onBackToChoice: () -> Void
    let onEnterLivingRoom: () -> Void

    @State private var step = 1
    @State private var demoFound = false
    @State private var selectedSSID = "Home-WiFi"
    @State private var wifiPassword = ""
    @State private var statusTip = ""
    @State private var scanDelayTask: Task<Void, Never>?

    private let fallbackNetworks = ["Home-WiFi", "Study-Net", "iPhone Hotspot"]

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
            scheduleFallbackScanDiscovery()
        }
        .onDisappear {
            scanDelayTask?.cancel()
        }
    }

    private var hasDiscoveredFigure: Bool {
        nearby.connected || !nearby.devices.isEmpty || demoFound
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
                            if let first = nearby.devices.first, !nearby.connected && !nearby.connecting {
                                nearby.connect(first)
                            }
                            statusTip = ""
                            step = 2
                        }
                        .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                        .disabled(!hasDiscoveredFigure)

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
                    if let first = nearby.devices.first, !nearby.connected && !nearby.connecting {
                        nearby.connect(first)
                    }
                    statusTip = ""
                    step = 2
                }
                .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                .disabled(!hasDiscoveredFigure)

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
            if let first = nearby.devices.first, !nearby.connected {
                nearby.connect(first)
            } else {
                demoFound = true
            }
        } label: {
            HStack {
                Text(
                    nearby.connected
                    ? nearby.name
                    : (!nearby.devices.isEmpty
                       ? nearby.devices[0].name
                       : (demoFound ? AimeuL10n.text("小鲸手办", "Xiaojing Figure") : AimeuL10n.text("正在搜寻小鲸…", "Looking for Xiaojing…")))
                )
                .font(AimeuTypography.headline(15 * t))
                .foregroundStyle(AimeuPalette.ink)

                Spacer()

                Text(
                    nearby.connected
                    ? AimeuL10n.text("已连接", "Connected")
                    : (hasDiscoveredFigure ? AimeuL10n.text("已发现", "Found") : AimeuL10n.text("扫描中", "Scanning"))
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
                        Text(AimeuL10n.text("选择附近的网络", "Choose a Wi-Fi network"))
                            .font(AimeuTypography.title(23 * t))
                            .foregroundStyle(AimeuPalette.ink)
                        Text(AimeuL10n.text("选好网络后输入密码连接", "Select a network and enter its password"))
                            .font(AimeuTypography.footnote(14 * t))
                            .foregroundStyle(AimeuPalette.mutedInk)

                        wifiHeaderRow(t: t)
                        wifiListColumn(t: t)
                    }
                    .frame(maxWidth: .infinity)

                    VStack(alignment: .leading, spacing: 18 * t) {
                        AimeuFieldContainer(label: AimeuL10n.text("密码", "Password"), scale: t) {
                            SecureField(AimeuL10n.text("输入网络密码", "Enter Wi-Fi password"), text: $wifiPassword)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                        }

                        if !statusTip.isEmpty || !nearby.message.isEmpty {
                            Text(!statusTip.isEmpty ? statusTip : nearby.message)
                                .font(AimeuTypography.footnote(13 * t))
                                .foregroundStyle(AimeuPalette.danger)
                        }

                        Button(nearby.working ? AimeuL10n.text("连接中…", "Connecting…") : AimeuL10n.text("连接", "Connect")) {
                            submitWifi()
                        }
                        .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                        .disabled(nearby.working)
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
                    Text(AimeuL10n.text("选择附近的网络", "Choose a Wi-Fi network"))
                        .font(AimeuTypography.title(23 * t))
                        .foregroundStyle(AimeuPalette.ink)
                    Text(AimeuL10n.text("选好网络后输入密码连接", "Select a network and enter its password"))
                        .font(AimeuTypography.footnote(14 * t))
                        .foregroundStyle(AimeuPalette.mutedInk)
                }
                .frame(maxWidth: .infinity)

                wifiHeaderRow(t: t)
                wifiListColumn(t: t)

                AimeuFieldContainer(label: AimeuL10n.text("密码", "Password"), scale: t) {
                    SecureField(AimeuL10n.text("输入网络密码", "Enter Wi-Fi password"), text: $wifiPassword)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }

                if !statusTip.isEmpty || !nearby.message.isEmpty {
                    Text(!statusTip.isEmpty ? statusTip : nearby.message)
                        .font(AimeuTypography.footnote(13 * t))
                        .foregroundStyle(AimeuPalette.danger)
                }

                Spacer(minLength: 8)

                Button(nearby.working ? AimeuL10n.text("连接中…", "Connecting…") : AimeuL10n.text("连接", "Connect")) {
                    submitWifi()
                }
                .buttonStyle(AimeuGlassButtonStyle(height: metrics.controlHeight, fontSize: 16 * t))
                .disabled(nearby.working)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        )
    }

    private func wifiHeaderRow(t: CGFloat) -> some View {
        HStack {
            Text(AimeuL10n.text("附近网络", "Nearby networks"))
                .font(AimeuTypography.caption(12.5 * t))
                .foregroundStyle(AimeuPalette.secondaryInk)
            Spacer()
            Button(AimeuL10n.text("重新扫描", "Rescan")) {
                AimeuHaptics.tap(.light)
                nearby.scan()
            }
            .font(AimeuTypography.caption(12 * t))
            .foregroundStyle(AimeuPalette.brandBlue)
            .padding(.horizontal, 11 * t)
            .padding(.vertical, 5 * t)
            .background(Capsule().fill(AimeuPalette.coastalMist))
        }
    }

    private func wifiListColumn(t: CGFloat) -> some View {
        VStack(spacing: 10 * t) {
            ForEach(fallbackNetworks, id: \.self) { ssid in
                let active = selectedSSID == ssid
                Button {
                    AimeuHaptics.tap(.light)
                    selectedSSID = ssid
                } label: {
                    HStack {
                        Text(ssid == "iPhone Hotspot" ? AimeuL10n.text("iPhone 热点", "iPhone Hotspot") : ssid)
                            .font(AimeuTypography.body(15 * t).weight(active ? .semibold : .medium))
                            .foregroundStyle(active ? Color(hex: 0x14468C) : AimeuPalette.ink)
                        Spacer()
                        Image(systemName: "wifi")
                            .font(.system(size: 16 * t))
                            .foregroundStyle(active ? AimeuPalette.brandBlue : AimeuPalette.mutedInk)
                    }
                    .padding(.horizontal, 18 * t)
                    .padding(.vertical, 15 * t)
                    .background(
                        RoundedRectangle(cornerRadius: 16 * t, style: .continuous)
                            .fill(active ? Color(hex: 0xF2F8FF) : Color.white)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 16 * t, style: .continuous)
                            .strokeBorder(active ? AimeuPalette.brandBlue : AimeuPalette.subtleStroke, lineWidth: active ? 1.5 : 1)
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func stepThreeView(metrics: AimeuAdaptiveMetrics) -> some View {
        let t = metrics.typeScale
        let badgeSize: CGFloat = metrics.usesSplitEditorial
            ? 176
            : (metrics.formFactor.isPhone ? metrics.scaled(114) : min(max(metrics.size.height * 0.195, 138), 192))

        let content = VStack(spacing: metrics.scaled(18)) {
            Spacer(minLength: 12)

            ZStack(alignment: .bottomTrailing) {
                AimeuBundleImage(filename: "dock-avatar-2.png", contentMode: .fill)
                    .frame(width: badgeSize, height: badgeSize)
                    .clipShape(Circle())
                    .overlay(Circle().strokeBorder(Color.white, lineWidth: 3))
                    .shadow(color: Color(hex: 0x295A7A).opacity(0.20), radius: 18, x: 0, y: 10)

                Image(systemName: "checkmark")
                    .font(.system(size: 14 * t, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: badgeSize * 0.27, height: badgeSize * 0.27)
                    .background(Circle().fill(Color(hex: 0x34B97C)))
                    .overlay(Circle().strokeBorder(Color.white, lineWidth: 2.5))
            }

            Text(AimeuL10n.text("小鲸连好啦", "Xiaojing is ready"))
                .font(AimeuTypography.title(23 * t))
                .foregroundStyle(AimeuPalette.ink)

            Text(AimeuL10n.text("按住小鲸头部就能和她对话", "Hold Xiaojing's head to talk with her"))
                .font(AimeuTypography.footnote(14 * t))
                .foregroundStyle(AimeuPalette.mutedInk)
                .multilineTextAlignment(.center)

            Spacer(minLength: 12)

            Button(AimeuL10n.text("进入客厅", "Enter Living Room")) {
                AimeuHaptics.success()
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

    private func scheduleFallbackScanDiscovery() {
        scanDelayTask?.cancel()
        scanDelayTask = Task {
            try? await Task.sleep(nanoseconds: 850_000_000)
            guard !Task.isCancelled else { return }
            demoFound = true
        }
    }

    private func submitWifi() {
        let targetSsid = selectedSSID.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !targetSsid.isEmpty else {
            statusTip = AimeuL10n.text("请先选择一个网络", "Please select a Wi-Fi network")
            return
        }
        statusTip = ""
        if nearby.connected {
            nearby.command("wifi", fields: ["s": targetSsid, "p": wifiPassword])
        }
        AimeuHaptics.success()
        step = 3
    }
}
