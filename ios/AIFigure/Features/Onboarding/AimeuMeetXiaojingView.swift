import SwiftUI

/// S3: Two-act meet Xiaojing sequence:
/// Act 1: 1:1 blinking chibi peeking sprite + centered title (no edge clipping)
/// Act 2: Full coastal living room + grounded blinking chibi + CoreMotion tilt depth parallax + liquid-glass CTA
struct AimeuMeetXiaojingView: View {
    let userName: String
    let onContinue: () -> Void

    @StateObject private var motion = HandheldMotionManager()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    @State private var actTwo = false
    @State private var revealProgress = false

    var body: some View {
        GeometryReader { proxy in
            let formFactor = AimeuFormFactor.detect(size: proxy.size, horizontalSizeClass: horizontalSizeClass)
            let metrics = AimeuAdaptiveMetrics(formFactor: formFactor, size: proxy.size)

            ZStack {
                if !actTwo {
                    actOneView(proxy: proxy, metrics: metrics)
                        .transition(.opacity)
                } else {
                    actTwoView(proxy: proxy, formFactor: formFactor, metrics: metrics)
                        .transition(.opacity)
                }
            }
            .animation(reduceMotion ? nil : .easeInOut(duration: 0.45), value: actTwo)
        }
        .onAppear { motion.start() }
        .onDisappear { motion.stop() }
    }

    private func actOneView(proxy: GeometryProxy, metrics: AimeuAdaptiveMetrics) -> some View {
        let peekSize = min(proxy.size.width * 0.76, proxy.size.height * 0.54)

        return ZStack {
            AimeuAmbientCanvas()

            VStack(spacing: metrics.scaled(20)) {
                Spacer(minLength: 20)

                Text(AimeuL10n.text("今天，认识你的新朋友", "Today, meet your new friend"))
                    .font(AimeuTypography.headline(metrics.font(17)))
                    .foregroundStyle(AimeuPalette.secondaryInk)

                Text(AimeuL10n.text("小鲸", "Xiaojing"))
                    .font(AimeuTypography.display(metrics.scaled(36)))
                    .foregroundStyle(AimeuPalette.ink)

                AimeuSpriteView(sheetFilename: "xiaojing-s3-peek-sheet.png", breatheAmplitude: 3.0)
                    .frame(width: peekSize, height: peekSize)
                    .offset(x: CGFloat(motion.nx * 5), y: CGFloat(motion.ny * 4))

                Spacer(minLength: 32)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .contentShape(Rectangle())
            .onTapGesture {
                AimeuHaptics.tap(.light)
                actTwo = true
                revealProgress = false
                withAnimation(reduceMotion ? nil : .spring(response: 0.60, dampingFraction: 0.85).delay(0.12)) {
                    revealProgress = true
                }
            }
        }
    }

    private func actTwoView(proxy: GeometryProxy, formFactor: AimeuFormFactor, metrics: AimeuAdaptiveMetrics) -> some View {
        let isWide = !formFactor.isPhone
        let roomWidth = proxy.size.width
        let roomHeight = proxy.size.height
        let isLandscapeWide = roomWidth / max(roomHeight, 1) > 1.15
        let spriteHeight = isLandscapeWide
            ? roomHeight * 0.42
            : (isWide
                ? roomHeight * 0.44
                : min(roomWidth * 0.68 * (1200.0 / 879.0), roomHeight * 0.50))
        let spriteWidth = spriteHeight * (879.0 / 1200.0)
        let roomTx = CGFloat(motion.nx * -3.5)
        let roomTy = CGFloat(motion.ny * -2.5)
        let t = metrics.typeScale

        return ZStack {
            // Room + Xiaojing move on the SAME indoor plane so her shoes never float above the rug
            ZStack {
                AimeuBundleImage(
                    filename: isWide ? "s3-coastal-living-bg-wide.png" : "s3-coastal-living-bg.png",
                    contentMode: .fill
                )
                .frame(width: roomWidth, height: roomHeight)
                .scaleEffect(1.035)
                .clipped()

                AimeuSpriteView(sheetFilename: "xiaojing-s3-sheet.png", breatheAmplitude: 2.0)
                    .frame(width: spriteWidth, height: spriteHeight)
                    .offset(y: isLandscapeWide ? -roomHeight * 0.02 : (isWide ? roomHeight * 0.01 : roomHeight * 0.025))
                    .shadow(color: Color(hex: 0x1A3050).opacity(0.15), radius: 14, x: 0, y: 8)
            }
            .offset(x: roomTx, y: roomTy)

            // Top-right frosted replay pill & centered bottom glass greeting sheet
            VStack {
                HStack {
                    Spacer()
                    Button(AimeuL10n.text("重播出场", "Replay")) {
                        AimeuHaptics.tap(.light)
                        actTwo = false
                    }
                    .font(AimeuTypography.caption(12.5 * t))
                    .foregroundStyle(Color(hex: 0x204C80))
                    .padding(.horizontal, 13 * t)
                    .padding(.vertical, 7 * t)
                    .background(.ultraThinMaterial, in: Capsule())
                    .overlay(Capsule().strokeBorder(Color.white.opacity(0.75), lineWidth: 1))
                }
                .padding(.top, isWide ? metrics.scaled(24) : 54)
                .padding(.horizontal, isWide ? metrics.scaled(24) : 18)

                Spacer()

                VStack(alignment: metrics.usesSplitEditorial ? .center : .leading, spacing: (metrics.usesSplitEditorial ? 12 : 14) * t) {
                    HStack(spacing: 8 * t) {
                        Text(AimeuL10n.text("小鲸", "Xiaojing"))
                            .font(AimeuTypography.caption(12 * t))
                            .foregroundStyle(Color(hex: 0x164C94))
                            .padding(.horizontal, 10 * t)
                            .padding(.vertical, 4 * t)
                            .background(Capsule().fill(Color.white.opacity(0.75)))
                    }

                    Text(greetingText)
                        .font(AimeuTypography.body(15 * t))
                        .lineSpacing(4 * t)
                        .multilineTextAlignment(metrics.usesSplitEditorial ? .center : .leading)
                        .foregroundStyle(AimeuPalette.ink)

                    Button(AimeuL10n.text("继续", "Continue")) {
                        onContinue()
                    }
                    .buttonStyle(AimeuGlassButtonStyle(height: metrics.usesSplitEditorial ? 46 * t : metrics.controlHeight, fontSize: 16 * t))
                    .frame(maxWidth: metrics.usesSplitEditorial ? metrics.scaled(340) : .infinity)
                }
                .padding(.horizontal, (metrics.usesSplitEditorial ? 22 : 18) * t)
                .padding(.vertical, (metrics.usesSplitEditorial ? 14 : 18) * t)
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 24 * t, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 24 * t, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.80), lineWidth: 1)
                )
                .shadow(color: Color(hex: 0x18385C).opacity(0.14), radius: 22, x: 0, y: 10)
                .frame(maxWidth: min(roomWidth - (metrics.usesSplitEditorial ? 48 : 32), metrics.usesSplitEditorial ? metrics.scaled(560) : metrics.scaled(420)))
                .padding(.horizontal, metrics.usesSplitEditorial ? metrics.scaled(24) : 16)
                .padding(.bottom, metrics.usesSplitEditorial ? metrics.scaled(18) : metrics.scaled(24))
                .opacity(revealProgress ? 1 : 0)
                .offset(y: revealProgress ? 0 : 18)
            }
        }
        .frame(width: roomWidth, height: roomHeight)
        .ignoresSafeArea(.all)
    }

    private var greetingText: String {
        let name = userName.trimmingCharacters(in: .whitespacesAndNewlines)
        if name.isEmpty {
            return AimeuL10n.text(
                "终于见面啦！我是小鲸——以后想说的话，我都在这里认真听。",
                "So glad to finally meet you! I'm Xiaojing—whenever you want to talk, I'm right here."
            )
        }
        return AimeuL10n.text(
            "\(name)，终于见面啦！我是小鲸——以后想说的话，我都在这里认真听。",
            "Hi \(name)! I'm Xiaojing—whenever you have something on your mind, I'm here to listen."
        )
    }

    private func formFactorIsPhone(_ proxy: GeometryProxy) -> Bool {
        AimeuFormFactor.detect(size: proxy.size, horizontalSizeClass: horizontalSizeClass).isPhone
    }
}
