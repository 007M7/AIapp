import SwiftUI

@main
struct AIFigureApp: App {
    @StateObject private var env = AppEnv()

    var body: some Scene {
        WindowGroup {
            #if DEVICE_PILOT
            if ProcessInfo.processInfo.arguments.contains(where: { $0.hasPrefix("--preview-") }) {
                DevicePilotView().environmentObject(env)
            } else if ProcessInfo.processInfo.arguments.contains("--legacy-tabs") {
                RootTabView().environmentObject(env).tint(T.navy).background(T.paper)
            } else {
                AppRootView().environmentObject(env)
            }
            #else
            AppRootView().environmentObject(env)
            #endif
        }
    }
}

/// 统一入口（Release 与 Debug 一致）：冷启动 S0 开屏 → 未登录/Onboarding → 客厅。
/// 旧五域 RootTabView 源码保留，但不再作为主入口（B-5 模块四）。
struct AppRootView: View {
    @EnvironmentObject private var env: AppEnv
    @StateObject private var session = AuthSessionStore.shared
    @State private var showSplash = true

    var body: some View {
        ZStack {
            Group {
                switch session.phase {
                case .loading:
                    ZStack {
                        Color.white.ignoresSafeArea()
                        ProgressView().tint(AimeuPalette.brandBlue)
                    }
                case .signedOut, .onboarding:
                    LoginFlowView()
                        .environmentObject(session)
                        .environmentObject(env)
                case .ready:
                    if env.activeWelcomeTour {
                        LoginFlowView()
                            .environmentObject(session)
                            .environmentObject(env)
                    } else {
                        LivingRoomPilotView()
                            .environmentObject(env)
                            .environmentObject(session)
                    }
                }
            }

            if showSplash {
                AimeuSplashView {
                    withAnimation(.easeOut(duration: 0.28)) {
                        showSplash = false
                    }
                }
                .transition(.opacity)
                .zIndex(10)
            }
        }
        .task { await session.bootstrap() }
    }
}

/// 全局共享对象：API 客户端、回复播放器、引导流程与开箱状态。
@MainActor
final class AppEnv: ObservableObject {
    let api = APIClient()
    let player = ReplyPlayer()

    @Published var showOnboarding: Bool
    @Published var activeWelcomeTour = false

    init() {
        showOnboarding = !UserDefaults.standard.bool(forKey: "onboarding.done.v1")
    }

    func beginWelcomeTour() {
        activeWelcomeTour = true
    }

    func completeWelcomeTour() {
        activeWelcomeTour = false
        finishOnboarding()
    }

    func finishOnboarding() {
        UserDefaults.standard.set(true, forKey: "onboarding.done.v1")
        showOnboarding = false
    }
}
