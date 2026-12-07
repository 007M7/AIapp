import SwiftUI

/// S0: Crisp white launch splash (`1.45s` — square Aimeu icon -> restrained Georgia `Ai` + handwritten `meu` reveal).
struct AimeuSplashView: View {
    let onFinished: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    @State private var iconVisible = false
    @State private var aiVisible = false
    @State private var meuProgress: CGFloat = 0
    @State private var finished = false

    var body: some View {
        GeometryReader { proxy in
            let factor = AimeuFormFactor.detect(size: proxy.size, horizontalSizeClass: horizontalSizeClass)
            let metrics = AimeuAdaptiveMetrics(formFactor: factor, size: proxy.size)
            let iconSize: CGFloat = metrics.scaled(86)
            let aiSize: CGFloat = metrics.scaled(44)
            let meuHeight: CGFloat = metrics.scaled(43)

            ZStack {
                Color.white.ignoresSafeArea()

                VStack(spacing: 18) {
                    AimeuBundleImage(filename: "aimeu-icon-1024.png", contentMode: .fit)
                        .frame(width: iconSize, height: iconSize)
                        .clipShape(RoundedRectangle(cornerRadius: iconSize * 0.25, style: .continuous))
                        .shadow(color: Color(hex: 0x3779BF).opacity(0.20), radius: 18, x: 0, y: 10)
                        .scaleEffect(iconVisible ? 1.0 : 0.88)
                        .offset(y: iconVisible ? 0 : 8)
                        .opacity(iconVisible ? 1 : 0)

                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text("Ai")
                            .font(AimeuTypography.brandAi(size: aiSize))
                            .foregroundStyle(AimeuPalette.aiSerifInk)
                            .tracking(-0.8)
                            .offset(y: aiVisible ? 0 : 4)
                            .opacity(aiVisible ? 1 : 0)

                        AimeuBundleImage(filename: "aimeu-meu-lettering-tight.png", contentMode: .fit)
                            .frame(height: meuHeight)
                            .mask(
                                GeometryReader { maskGeo in
                                    Rectangle()
                                        .frame(width: max(0, maskGeo.size.width * meuProgress), height: maskGeo.size.height)
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                }
                            )
                            .offset(y: 4)
                    }
                    .shadow(color: Color(hex: 0x4B8FCA).opacity(0.10), radius: 6, x: 0, y: 3)
                }
                .offset(y: -10)
            }
        }
        .onAppear {
            if reduceMotion {
                iconVisible = true
                aiVisible = true
                meuProgress = 1
                Task {
                    try? await Task.sleep(nanoseconds: 550_000_000)
                    completeOnce()
                }
                return
            }

            withAnimation(.spring(response: 0.40, dampingFraction: 0.78).delay(0.04)) {
                iconVisible = true
            }
            withAnimation(.easeOut(duration: 0.28).delay(0.22)) {
                aiVisible = true
            }
            withAnimation(.timingCurve(0.25, 0.1, 0.3, 1.0, duration: 0.68).delay(0.36)) {
                meuProgress = 1
            }
            Task {
                try? await Task.sleep(nanoseconds: 1_450_000_000)
                completeOnce()
            }
        }
    }

    private func completeOnce() {
        guard !finished else { return }
        finished = true
        onFinished()
    }
}
