import SwiftUI
import UIKit

// MARK: - Brand Palette & Surface Tokens (Unified across iPhone / Foldable / iPad)

enum AimeuPalette {
    static let brandBlue = Color(hex: 0x246BCE)
    static let brandBlueBright = Color(hex: 0x3B89F5)
    static let skyAccent = Color(hex: 0x5CA2FA)
    static let ink = Color(hex: 0x0C1B33)
    static let bodyInk = Color(hex: 0x1D314E)
    static let secondaryInk = Color(hex: 0x5E738F)
    static let mutedInk = Color(hex: 0x8B9EB7)
    static let canvasGrouped = Color(hex: 0xF4F7FB)
    static let cardSurface = Color.white
    static let fieldResting = Color(hex: 0xF3F6FB)
    static let hairline = Color(hex: 0xE6EEF7)
    static let subtleStroke = Color(hex: 0x0F2344).opacity(0.06)
    static let coastalMist = Color(hex: 0xEAF2FE)
    static let mintReady = Color(hex: 0x2F9468)
    static let danger = Color(hex: 0xC64545)
    static let aiSerifInk = Color(hex: 0x102D59)
}

// MARK: - Typography (SF Pro + Restrained SF Pro Rounded + Brand Serif)

enum AimeuTypography {
    static func brandAi(_ size: CGFloat = 44) -> Font {
        .custom("Georgia-BoldItalic", size: size, relativeTo: .largeTitle)
    }

    static func brandAi(size: CGFloat) -> Font {
        brandAi(size)
    }

    static func slogan(_ size: CGFloat) -> Font {
        .system(size: size, weight: .bold, design: .rounded)
    }

    static func display(_ size: CGFloat = 28) -> Font {
        .system(size: size, weight: .bold, design: .rounded)
    }

    static func title(_ size: CGFloat = 27) -> Font {
        .system(size: size, weight: .bold, design: .default)
    }

    static func headline(_ size: CGFloat = 17) -> Font {
        .system(size: size, weight: .semibold, design: .default)
    }

    static func body(_ size: CGFloat = 15.5) -> Font {
        .system(size: size, weight: .regular, design: .default)
    }

    static func footnote(_ size: CGFloat = 13) -> Font {
        .system(size: size, weight: .regular, design: .default)
    }

    static func caption(_ size: CGFloat = 12.5) -> Font {
        .system(size: size, weight: .semibold, design: .default)
    }
}

// MARK: - Bilingual UI Strings (zh-Hans / en)

enum AimeuL10n {
    static var isEnglish: Bool {
        Locale.preferredLanguages.first?.lowercased().hasPrefix("en") == true
    }

    static func text(_ zh: String, _ en: String) -> String {
        isEnglish ? en : zh
    }

    static var sloganLead: String { text("听见你", "Heard.") }
    static var sloganSub: String { text("更懂自己", "Truly understood.") }
}

// MARK: - Haptic Feedback Helper

enum AimeuHaptics {
    @MainActor
    static func tap(_ style: UIImpactFeedbackGenerator.FeedbackStyle = .light) {
        let generator = UIImpactFeedbackGenerator(style: style)
        generator.prepare()
        generator.impactOccurred()
    }

    @MainActor
    static func success() {
        let generator = UINotificationFeedbackGenerator()
        generator.prepare()
        generator.notificationOccurred(.success)
    }
}

// MARK: - Unified iOS Continuous-Capsule Button Styles

struct AimeuGlassButtonStyle: ButtonStyle {
    var height: CGFloat = 52
    var fontSize: CGFloat = 16

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(AimeuTypography.headline(fontSize))
            .foregroundStyle(Color(hex: 0x154896))
            .frame(maxWidth: .infinity)
            .frame(minHeight: height)
            .background(
                ZStack {
                    Capsule()
                        .fill(.ultraThinMaterial)
                    Capsule()
                        .fill(
                            LinearGradient(
                                colors: [
                                    Color.white.opacity(configuration.isPressed ? 0.68 : 0.86),
                                    Color(hex: 0xEBF5FF).opacity(configuration.isPressed ? 0.54 : 0.68)
                                ],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                        )
                }
            )
            .overlay(
                Capsule()
                    .strokeBorder(
                        LinearGradient(
                            colors: [Color.white.opacity(0.96), Color.white.opacity(0.62)],
                            startPoint: .top,
                            endPoint: .bottom
                        ),
                        lineWidth: 1
                    )
            )
            .shadow(color: Color(hex: 0x123469).opacity(configuration.isPressed ? 0.06 : 0.13), radius: configuration.isPressed ? 4 : 13, x: 0, y: configuration.isPressed ? 2 : 6)
            .scaleEffect(configuration.isPressed ? 0.982 : 1.0)
            .animation(.spring(response: 0.24, dampingFraction: 0.78), value: configuration.isPressed)
            .onChange(of: configuration.isPressed) { pressed in
                if pressed { AimeuHaptics.tap(.light) }
            }
    }
}

struct AimeuPrimaryButtonStyle: ButtonStyle {
    var height: CGFloat = 52
    var fontSize: CGFloat = 16

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(AimeuTypography.headline(fontSize))
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .frame(minHeight: height)
            .background(
                Capsule()
                    .fill(
                        LinearGradient(
                            colors: [
                                AimeuPalette.brandBlueBright.opacity(configuration.isPressed ? 0.92 : 1.0),
                                AimeuPalette.brandBlue
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
            )
            .overlay(
                Capsule()
                    .strokeBorder(Color.white.opacity(0.32), lineWidth: 0.75)
            )
            .shadow(color: AimeuPalette.brandBlue.opacity(configuration.isPressed ? 0.14 : 0.28), radius: configuration.isPressed ? 4 : 12, x: 0, y: configuration.isPressed ? 2 : 6)
            .scaleEffect(configuration.isPressed ? 0.982 : 1.0)
            .animation(.spring(response: 0.24, dampingFraction: 0.78), value: configuration.isPressed)
            .onChange(of: configuration.isPressed) { pressed in
                if pressed { AimeuHaptics.tap(.light) }
            }
    }
}

struct AimeuSubtleLinkStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(AimeuTypography.footnote(14).weight(.medium))
            .foregroundStyle(AimeuPalette.mutedInk.opacity(configuration.isPressed ? 0.55 : 0.95))
            .frame(minHeight: 44)
            .contentShape(Rectangle())
    }
}

// MARK: - Unified Text Input Field Container

struct AimeuFieldContainer<Content: View>: View {
    let label: String
    var isFocused: Bool = false
    var scale: CGFloat = 1.0
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 7 * scale) {
            Text(label)
                .font(AimeuTypography.caption(12.5 * scale))
                .foregroundStyle(AimeuPalette.secondaryInk)
                .padding(.leading, 4)

            content()
                .font(AimeuTypography.body(15.5 * scale))
                .foregroundStyle(AimeuPalette.ink)
                .padding(.horizontal, 14 * scale)
                .frame(minHeight: 50 * scale)
                .background(
                    RoundedRectangle(cornerRadius: 16 * scale, style: .continuous)
                        .fill(isFocused ? Color.white : AimeuPalette.fieldResting)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 16 * scale, style: .continuous)
                        .strokeBorder(isFocused ? AimeuPalette.brandBlue.opacity(0.52) : AimeuPalette.subtleStroke, lineWidth: isFocused ? 1.5 : 1)
                )
                .shadow(color: isFocused ? AimeuPalette.brandBlue.opacity(0.08) : .clear, radius: 10, x: 0, y: 4)
                .animation(.easeOut(duration: 0.16), value: isFocused)
        }
    }
}

// MARK: - Ambient Porcelain & Sea-Mist Aura Backdrop

struct AimeuAmbientCanvas: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(hex: 0xFAFCFF), Color.white, Color(hex: 0xF8FBFF)],
                startPoint: .top,
                endPoint: .bottom
            )
            RadialGradient(
                colors: [AimeuPalette.skyAccent.opacity(0.11), AimeuPalette.skyAccent.opacity(0.03), .clear],
                center: UnitPoint(x: 0.92, y: 0.04),
                startRadius: 16,
                endRadius: 460
            )
            RadialGradient(
                colors: [AimeuPalette.brandBlue.opacity(0.07), .clear],
                center: UnitPoint(x: 0.08, y: 0.96),
                startRadius: 16,
                endRadius: 420
            )
        }
        .ignoresSafeArea()
    }
}

// MARK: - Bundle Image & Horizontal 2-Frame Sprite Sheet Loader

enum AimeuAssetLoader {
    private static let cache = NSCache<NSString, UIImage>()

    static func uiImage(named filename: String) -> UIImage? {
        if let cached = cache.object(forKey: filename as NSString) {
            return cached
        }
        if let baseURL = Bundle.main.resourceURL?.appendingPathComponent("LivingRoomAssets/assets", isDirectory: true) {
            let fileURL = baseURL.appendingPathComponent(filename)
            if let img = UIImage(contentsOfFile: fileURL.path) {
                cache.setObject(img, forKey: filename as NSString)
                return img
            }
        }
        if let named = UIImage(named: filename) {
            cache.setObject(named, forKey: filename as NSString)
            return named
        }
        return nil
    }

    static func croppedFrame(named filename: String, frameIndex: Int, frameCount: Int = 2) -> UIImage? {
        let key = "\(filename)#\(frameIndex)/\(frameCount)" as NSString
        if let cached = cache.object(forKey: key) {
            return cached
        }
        guard let sheet = uiImage(named: filename), let cg = sheet.cgImage, frameCount > 0 else {
            return nil
        }
        let frameWidth = cg.width / frameCount
        let cropRect = CGRect(x: frameIndex * frameWidth, y: 0, width: frameWidth, height: cg.height)
        guard let sub = cg.cropping(to: cropRect) else { return nil }
        let frame = UIImage(cgImage: sub, scale: sheet.scale, orientation: sheet.imageOrientation)
        cache.setObject(frame, forKey: key)
        return frame
    }
}

struct AimeuBundleImage: View {
    let filename: String
    var contentMode: ContentMode = .fit

    var body: some View {
        if let ui = AimeuAssetLoader.uiImage(named: filename) {
            Image(uiImage: ui)
                .resizable()
                .aspectRatio(contentMode: contentMode)
        } else {
            Image(systemName: "sparkles")
                .font(.largeTitle)
                .foregroundStyle(AimeuPalette.skyAccent.opacity(0.45))
        }
    }
}

/// Renders a 2-frame horizontal sprite sheet (open eyes | blink eyes) with gentle breathing & periodic blink.
struct AimeuSpriteView: View {
    let sheetFilename: String
    var breatheAmplitude: CGFloat = 3.5

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isBlinking = false
    @State private var breathPhase = false
    @State private var blinkTask: Task<Void, Never>?

    var body: some View {
        Group {
            if let frame = AimeuAssetLoader.croppedFrame(named: sheetFilename, frameIndex: isBlinking ? 1 : 0, frameCount: 2) {
                Image(uiImage: frame)
                    .resizable()
                    .aspectRatio(contentMode: .fit)
            } else {
                AimeuBundleImage(filename: sheetFilename, contentMode: .fit)
            }
        }
        .offset(y: reduceMotion ? 0 : (breathPhase ? -breatheAmplitude : 0))
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 2.3).repeatForever(autoreverses: true)) {
                breathPhase = true
            }
            blinkTask?.cancel()
            blinkTask = Task {
                while !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: 3_600_000_000)
                    guard !Task.isCancelled else { break }
                    isBlinking = true
                    try? await Task.sleep(nanoseconds: 145_000_000)
                    guard !Task.isCancelled else { break }
                    isBlinking = false
                }
            }
        }
        .onDisappear {
            blinkTask?.cancel()
            blinkTask = nil
        }
    }
}
