import SwiftUI

// MARK: - Universal Form Factor Classification (iPhone / Foldable / iPad Portrait & Landscape)

enum AimeuFormFactor: Equatable {
    case compactPhone     // iPhone SE / mini (<= 375pt or height < 700pt)
    case standardPhone    // iPhone 14 / 15 / 16 / Pro (376...414pt)
    case largePhone       // iPhone Plus / Pro Max (>= 415pt compact width)
    case foldableSquare   // Unfolded foldable / Duo / iPad Split View (~1:1 aspect)
    case tabletPortrait   // iPad regular width, portrait
    case tabletLandscape  // iPad regular width, landscape

    static func detect(size: CGSize, horizontalSizeClass: UserInterfaceSizeClass?) -> AimeuFormFactor {
        let w = max(size.width, 1)
        let h = max(size.height, 1)
        let aspect = w / h

        if w >= 860 && aspect > 1.15 {
            return .tabletLandscape
        }
        if min(w, h) >= 480 && (0.78...1.25).contains(aspect) {
            return .foldableSquare
        }
        if horizontalSizeClass == .regular {
            return w >= h ? .tabletLandscape : .tabletPortrait
        }
        if w <= 375 || h < 700 {
            return .compactPhone
        }
        if w >= 415 {
            return .largePhone
        }
        return .standardPhone
    }

    var isPhone: Bool {
        switch self {
        case .compactPhone, .standardPhone, .largePhone: return true
        case .foldableSquare, .tabletPortrait, .tabletLandscape: return false
        }
    }
}

struct AimeuAdaptiveMetrics {
    let formFactor: AimeuFormFactor
    let size: CGSize

    /// Continuous proportional layout/illustration scale derived from live viewport dimensions vs 393×852 baseline.
    var layoutScale: CGFloat {
        let w = max(size.width, 320)
        let h = max(size.height, 560)
        switch formFactor {
        case .tabletLandscape:
            return min(1.48, max(1.10, min(w / 900.0, h / 630.0)))
        case .foldableSquare, .tabletPortrait:
            return min(1.52, max(1.05, min(w / 560.0, h / 650.0)))
        case .compactPhone, .standardPhone, .largePhone:
            return min(1.14, max(0.86, min(w / 393.0, h / 750.0)))
        }
    }

    /// Ergonomic typography & interactive control scale paired continuously with `layoutScale`.
    var typeScale: CGFloat {
        1.0 + (layoutScale - 1.0) * 0.68
    }

    func scaled(_ base: CGFloat) -> CGFloat {
        base * layoutScale
    }

    func font(_ base: CGFloat) -> CGFloat {
        base * typeScale
    }

    var controlHeight: CGFloat { 52 * typeScale }
    var fieldHeight: CGFloat { 50 * typeScale }

    var horizontalPadding: CGFloat {
        switch formFactor {
        case .compactPhone, .standardPhone, .largePhone:
            return 24 * layoutScale
        case .foldableSquare, .tabletPortrait:
            return 28 * layoutScale
        case .tabletLandscape:
            return 36 * layoutScale
        }
    }

    var verticalSpacing: CGFloat {
        18 * layoutScale
    }

    var maxFormWidth: CGFloat {
        if formFactor.isPhone {
            return 410 * layoutScale
        }
        return usesSplitEditorial ? 430 * typeScale : 430 * layoutScale
    }

    var splitContainerWidth: CGFloat {
        min(max(size.width - 72, 320), 740 * layoutScale)
    }

    var heroScale: CGFloat {
        layoutScale
    }

    var sloganFontSize: CGFloat {
        (AimeuL10n.isEnglish ? 24 : 31) * layoutScale
    }

    var usesSplitEditorial: Bool {
        switch formFactor {
        case .tabletLandscape: return true
        case .foldableSquare: return size.width >= 860
        default: return false
        }
    }

    var usesFloatingCard: Bool {
        switch formFactor {
        case .foldableSquare, .tabletPortrait: return true
        default: return false
        }
    }
}

// MARK: - Responsive Onboarding Container

struct AimeuOnboardingScaffold<Visual: View, FormContent: View>: View {
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    @ViewBuilder let visual: (AimeuAdaptiveMetrics) -> Visual
    @ViewBuilder let content: (AimeuAdaptiveMetrics) -> FormContent

    var body: some View {
        GeometryReader { proxy in
            let formFactor = AimeuFormFactor.detect(size: proxy.size, horizontalSizeClass: horizontalSizeClass)
            let metrics = AimeuAdaptiveMetrics(formFactor: formFactor, size: proxy.size)
            let cardRadius = metrics.font(28)

            ZStack {
                AimeuAmbientCanvas()

                if metrics.usesSplitEditorial {
                    HStack(spacing: metrics.scaled(44)) {
                        VStack {
                            Spacer(minLength: 0)
                            visual(metrics)
                            Spacer(minLength: 0)
                        }
                        .frame(maxWidth: .infinity)

                        ScrollView(showsIndicators: false) {
                            content(metrics)
                                .padding(metrics.font(28))
                        }
                        .frame(width: min(metrics.maxFormWidth, metrics.splitContainerWidth * 0.56))
                        .frame(maxHeight: min(proxy.size.height - metrics.scaled(56), metrics.scaled(640)))
                        .background(
                            RoundedRectangle(cornerRadius: cardRadius, style: .continuous)
                                .fill(Color.white.opacity(0.92))
                                .shadow(color: Color(hex: 0x1D4A80).opacity(0.10), radius: 28, x: 0, y: 12)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: cardRadius, style: .continuous)
                                .strokeBorder(Color.white.opacity(0.95), lineWidth: 1)
                        )
                    }
                    .frame(maxWidth: metrics.splitContainerWidth)
                    .padding(.vertical, metrics.scaled(28))
                } else if metrics.usesFloatingCard {
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: metrics.verticalSpacing) {
                            visual(metrics)
                            content(metrics)
                        }
                        .padding(metrics.font(28))
                        .frame(width: min(proxy.size.width - 48, metrics.maxFormWidth))
                        .background(
                            RoundedRectangle(cornerRadius: cardRadius, style: .continuous)
                                .fill(Color.white.opacity(0.94))
                                .shadow(color: Color(hex: 0x1D4A80).opacity(0.10), radius: 28, x: 0, y: 12)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: cardRadius, style: .continuous)
                                .strokeBorder(Color.white, lineWidth: 1)
                        )
                        .padding(.vertical, metrics.scaled(28))
                        .frame(minHeight: proxy.size.height)
                    }
                    .frame(maxWidth: .infinity)
                } else {
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: metrics.verticalSpacing) {
                            visual(metrics)
                            content(metrics)
                        }
                        .padding(.horizontal, metrics.horizontalPadding)
                        .padding(.top, formFactor == .compactPhone ? 12 : 22)
                        .padding(.bottom, 24)
                        .frame(maxWidth: metrics.maxFormWidth)
                        .frame(minHeight: proxy.size.height, alignment: .top)
                        .frame(maxWidth: .infinity)
                    }
                }
            }
        }
    }
}

// MARK: - Full-Height Setup Stage Container (S4 / S5 Zero Top/Bottom Chasm on Duo & iPad)

struct AimeuSetupStageScaffold<Header: View, BodyContent: View>: View {
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    @ViewBuilder let header: (AimeuAdaptiveMetrics) -> Header
    @ViewBuilder let bodyContent: (AimeuAdaptiveMetrics) -> BodyContent

    var body: some View {
        GeometryReader { proxy in
            let formFactor = AimeuFormFactor.detect(size: proxy.size, horizontalSizeClass: horizontalSizeClass)
            let metrics = AimeuAdaptiveMetrics(formFactor: formFactor, size: proxy.size)
            let stageWidth: CGFloat = {
                switch formFactor {
                case .compactPhone, .standardPhone, .largePhone:
                    return min(max(proxy.size.width - metrics.horizontalPadding * 2, 280), metrics.maxFormWidth)
                case .foldableSquare, .tabletPortrait:
                    return min(proxy.size.width - 56, 640)
                case .tabletLandscape:
                    return min(proxy.size.width - 88, 980)
                }
            }()
            let topPad: CGFloat = formFactor.isPhone ? (formFactor == .compactPhone ? 18 : 24) : 28
            let bottomPad: CGFloat = formFactor.isPhone ? 24 : 30

            ZStack {
                AimeuAmbientCanvas()

                VStack(spacing: metrics.scaled(16)) {
                    header(metrics)
                    bodyContent(metrics)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .frame(width: stageWidth, height: max(proxy.size.height - topPad - bottomPad, 320))
                .padding(.top, topPad)
                .padding(.bottom, bottomPad)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            }
        }
    }
}

// MARK: - Full-Bleed Living Room Stage Container (Dual-Aspect Portrait & Panoramic Wide Support)

/// Renders the S6 WKWebView stage full-bleed across iPhone, Foldable/Duo, and iPad.
/// Inside `scene.js`, viewport aspect ratio (> 0.68) automatically switches between
/// `s6-room-shell.png` (portrait iPhones) and `s6-room-shell-wide.png` (Foldable & iPad)
/// while height-driven CSS keeps Xiaojing centered and grounded on the whale rug.
struct AimeuLivingRoomStageFrame<Content: View>: View {
    @ViewBuilder let content: () -> Content

    var body: some View {
        GeometryReader { proxy in
            content()
                .frame(width: proxy.size.width, height: proxy.size.height)
                .ignoresSafeArea(.container, edges: .all)
        }
    }
}
