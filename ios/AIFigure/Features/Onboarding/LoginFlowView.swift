import SwiftUI
import CryptoKit

/// Unified Aimeu Onboarding Flow (meu-first):
/// S1 (Email-only OTP + single consent) -> S2 (Meet meu) -> Profile (Name + 3-wheel Birthday)
/// -> S4 (Figure choice: no figure -> meu living room directly; have figure -> S3 Meet Xiaojing -> S5 Pairing).
/// Returning users go straight from S1 to S6 Living Room (`AppRootView` routes to `LivingRoomPilotView` once ready).
/// Xiaojing is only revealed on the have-figure path; users without a figure never see her during onboarding.
struct LoginFlowView: View {
    @EnvironmentObject private var session: AuthSessionStore
    @EnvironmentObject private var env: AppEnv
    @StateObject private var nearby = NearbyDeviceStore()

    @State private var step: FlowStep = .s1Login
    @State private var email = AimeuLocalPreferences.savedEmail
    @State private var code = ""
    @State private var invite = ""
    @State private var agreedConsent = false
    @State private var showTermsSheet = false
    @State private var cooldown = 0
    @State private var localTip = ""
    @State private var profileUserName = ""
    @State private var timerTask: Task<Void, Never>?

    @FocusState private var focusedField: LoginField?

    private enum FlowStep: Int {
        case s1Login, s2Meu, profile, s3Xiaojing, s4Choice, s5Pairing
    }

    private enum LoginField: Hashable {
        case email, code, invite
    }

    var body: some View {
        ZStack {
            switch step {
            case .s1Login:
                s1LoginView
                    .transition(.opacity)
            case .s2Meu:
                AimeuMeetMeuView {
                    withAnimation(.easeInOut(duration: 0.3)) { step = .profile }
                }
                .transition(.opacity)
            case .profile:
                AimeuProfileSetupView { enteredName, _ in
                    profileUserName = enteredName
                    withAnimation(.easeInOut(duration: 0.3)) { step = .s4Choice }
                }
                .transition(.opacity)
            case .s4Choice:
                AimeuFigureChoiceView(
                    onBack: { withAnimation(.easeInOut(duration: 0.25)) { step = .profile } },
                    onHaveFigure: { withAnimation(.easeInOut(duration: 0.25)) { step = .s3Xiaojing } },
                    onNoFigure: { completeOnboardingIntoLivingRoom() }
                )
                .transition(.opacity)
            case .s3Xiaojing:
                AimeuMeetXiaojingView(userName: profileUserName.isEmpty ? session.userName : profileUserName) {
                    withAnimation(.easeInOut(duration: 0.3)) { step = .s5Pairing }
                }
                .transition(.opacity)
            case .s5Pairing:
                AimeuFigurePairingView(
                    nearby: nearby,
                    onBackToChoice: { withAnimation(.easeInOut(duration: 0.25)) { step = .s4Choice } },
                    onEnterLivingRoom: { completeOnboardingIntoLivingRoom() }
                )
                .transition(.opacity)
            }
        }
        .sheet(isPresented: $showTermsSheet) {
            termsSheetView
        }
        .onAppear {
            if session.phase == .onboarding && !session.needsConsent && !env.activeWelcomeTour && step == .s1Login {
                env.beginWelcomeTour()
                step = .s2Meu
            }
        }
        .onDisappear {
            timerTask?.cancel()
        }
    }

    // MARK: - S1 Email-Only Login

    private var s1LoginView: some View {
        AimeuOnboardingScaffold { metrics in
            VStack(spacing: metrics.scaled(14)) {
                AimeuBundleImage(filename: "aimeu-icon-1024.png", contentMode: .fit)
                    .frame(width: metrics.scaled(68), height: metrics.scaled(68))
                    .clipShape(RoundedRectangle(cornerRadius: metrics.scaled(18), style: .continuous))
                    .shadow(color: Color(hex: 0x3779BF).opacity(0.22), radius: 14, x: 0, y: 7)

                Text(AimeuL10n.text("欢迎来到 Aimeu", "Welcome to Aimeu"))
                    .font(AimeuTypography.title(metrics.font(26)))
                    .foregroundStyle(AimeuPalette.ink)
            }
            .padding(.top, metrics.formFactor == .compactPhone ? 6 : 16)
        } content: { metrics in
            VStack(alignment: .leading, spacing: metrics.scaled(14)) {
                AimeuFieldContainer(label: AimeuL10n.text("邮箱", "Email"), isFocused: focusedField == .email, scale: metrics.typeScale) {
                    TextField(AimeuL10n.text("请输入邮箱", "Enter your email"), text: $email)
                        .keyboardType(.emailAddress)
                        .textContentType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focusedField, equals: .email)
                }

                AimeuFieldContainer(label: AimeuL10n.text("验证码", "Verification Code"), isFocused: focusedField == .code, scale: metrics.typeScale) {
                    HStack(spacing: 8) {
                        TextField(AimeuL10n.text("请输入 6 位验证码", "Enter 6-digit code"), text: $code)
                            .keyboardType(.numberPad)
                            .textContentType(.oneTimeCode)
                            .focused($focusedField, equals: .code)
                            .onChange(of: code) { val in
                                if val.count > 6 { code = String(val.prefix(6)) }
                            }

                        Button {
                            sendOTP()
                        } label: {
                            Text(cooldown > 0 ? "\(cooldown)s" : AimeuL10n.text("获取验证码", "Send Code"))
                                .font(AimeuTypography.caption(metrics.font(12.5)).monospacedDigit())
                                .foregroundStyle(cooldown > 0 || email.trimmingCharacters(in: .whitespaces).isEmpty ? AimeuPalette.mutedInk : AimeuPalette.brandBlue)
                                .padding(.horizontal, metrics.font(11))
                                .padding(.vertical, metrics.font(6))
                                .background(Capsule().fill(AimeuPalette.coastalMist))
                        }
                        .disabled(email.trimmingCharacters(in: .whitespaces).isEmpty || cooldown > 0 || session.busy)
                    }
                }

                AimeuFieldContainer(label: AimeuL10n.text("邀请码", "Invite Code"), isFocused: focusedField == .invite, scale: metrics.typeScale) {
                    TextField(AimeuL10n.text("请输入邀请码（新用户必填）", "Enter invite code (new users)"), text: $invite)
                        .textInputAutocapitalization(.characters)
                        .autocorrectionDisabled()
                        .focused($focusedField, equals: .invite)
                }

                if let msg = (!localTip.isEmpty ? localTip : session.lastError) {
                    Text(msg)
                        .font(AimeuTypography.footnote(metrics.font(13)))
                        .foregroundStyle(AimeuPalette.danger)
                        .padding(.horizontal, 4)
                }

                Button(session.busy ? AimeuL10n.text("登录中…", "Signing In…") : AimeuL10n.text("登录", "Sign In")) {
                    submitLogin()
                }
                .buttonStyle(AimeuPrimaryButtonStyle(height: metrics.controlHeight, fontSize: metrics.font(16)))
                .disabled(session.busy)
                .padding(.top, 4)

                // Single centered consent row below primary CTA
                HStack(alignment: .center, spacing: 8) {
                    Button {
                        AimeuHaptics.tap(.light)
                        agreedConsent.toggle()
                    } label: {
                        Image(systemName: agreedConsent ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: metrics.font(20)))
                            .foregroundStyle(agreedConsent ? AimeuPalette.brandBlue : AimeuPalette.mutedInk)
                    }
                    .buttonStyle(.plain)

                    HStack(spacing: 2) {
                        Text(AimeuL10n.text("我已阅读并同意", "I agree to "))
                            .font(AimeuTypography.caption(metrics.font(12)))
                            .foregroundStyle(AimeuPalette.mutedInk)
                        Button(AimeuL10n.text("《用户协议与隐私及信息保护条款》", "Terms & Privacy Policy")) {
                            showTermsSheet = true
                        }
                        .font(AimeuTypography.caption(metrics.font(12)).weight(.semibold))
                        .foregroundStyle(AimeuPalette.brandBlue)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .center)
                .padding(.top, 2)
            }
        }
    }

    private var termsSheetView: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 18) {
                Text(AimeuL10n.text("用户协议与隐私及信息保护条款", "Terms & Privacy Policy"))
                    .font(AimeuTypography.title(20))
                    .foregroundStyle(AimeuPalette.ink)

                Text(AimeuL10n.isEnglish
                    ? "Single confirmation covers the Terms of Service, Privacy Policy, and Sensitive Data & Experience Improvement terms (including personalization, quality evaluation, and model improvement)."
                    : Self.consolidatedConsentText)
                .font(AimeuTypography.body(15))
                .lineSpacing(4)
                .foregroundStyle(AimeuPalette.secondaryInk)

                Spacer()

                Button(AimeuL10n.text("我知道了", "Got it")) {
                    showTermsSheet = false
                }
                .buttonStyle(AimeuPrimaryButtonStyle())
            }
            .padding(24)
            .navigationBarTitleDisplayMode(.inline)
        }
        .presentationDetents([.medium])
    }

    // MARK: - Actions

    private func sendOTP() {
        let trimmedEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedEmail.isEmpty else {
            localTip = AimeuL10n.text("请输入邮箱地址", "Please enter your email")
            return
        }
        localTip = ""
        Task {
            if await session.sendCode(email: trimmedEmail) {
                startCooldown()
            }
        }
    }

    private func submitLogin() {
        focusedField = nil
        let cleanEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanCode = code.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanInvite = invite.trimmingCharacters(in: .whitespacesAndNewlines)

        guard !cleanEmail.isEmpty, cleanCode.count >= 4 else {
            localTip = AimeuL10n.text("请填写邮箱与验证码", "Please enter email and verification code")
            return
        }
        guard agreedConsent else {
            localTip = AimeuL10n.text("请先勾选同意协议条款", "Please check the agreement box first")
            return
        }

        localTip = ""
        AimeuLocalPreferences.savedEmail = cleanEmail

        Task {
            let ok = await session.verify(email: cleanEmail, code: cleanCode, invite: cleanInvite.isEmpty ? nil : cleanInvite)
            guard ok else { return }

            if session.needsConsent {
                let sha = Self.localConsentSHA()
                _ = await session.submitConsents(adaptUse: false, evalUse: false, trainUse: false, textSHA: sha)
                // Re-evaluate: an existing account that only lacked consent must not be sent
                // through the new-user welcome tour / profile steps again.
                await session.finishOnboarding()
            }

            if session.phase == .onboarding {
                env.beginWelcomeTour()
                withAnimation(.easeInOut(duration: 0.3)) {
                    step = .s2Meu
                }
            } else {
                env.completeWelcomeTour()
            }
        }
    }

    private func completeOnboardingIntoLivingRoom() {
        Task {
            await session.finishOnboarding()
            env.completeWelcomeTour()
        }
    }

    private func startCooldown() {
        cooldown = 60
        timerTask?.cancel()
        timerTask = Task {
            while cooldown > 0, !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                cooldown -= 1
            }
        }
    }

    static let consolidatedConsentText = "本单勾选涵盖《用户服务协议》《隐私政策》及《敏感信息与体验优化条款》（含个性化适配、服务质量评估与模型体验改进说明），确认后一次性完成协议存证。"

    /// Bundle-ready SHA-256 hash of consolidated beta consent notice.
    static func localConsentSHA() -> String {
        let digest = SHA256.hash(data: Data(consolidatedConsentText.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }
}
