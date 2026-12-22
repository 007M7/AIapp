import SwiftUI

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
    @State private var displayedTerms: ConsentMetadata?
    @State private var acceptedTerms: ConsentMetadata?
    @State private var loadingTerms = false
    @State private var submitting = false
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
        .task {
            if step == .s1Login { await loadTermsIfNeeded() }
        }
        .onChange(of: session.phase) { newPhase in
            if newPhase == .signedOut {
                nearby.close()
                step = .s1Login
                agreedConsent = false
                acceptedTerms = nil
                code = ""
                invite = ""
                localTip = ""
                profileUserName = ""
            }
        }
        .onDisappear {
            timerTask?.cancel()
            nearby.close()
        }
    }

    // MARK: - S1 Email-Only Login

    private var pendingConfirmation: Bool {
        session.phase == .onboarding && session.me != nil && session.needsConsent
    }

    private var primaryTitle: String {
        if submitting || session.busy { return AimeuL10n.text("请稍候…", "Please wait…") }
        if pendingConfirmation && displayedTerms == nil {
            return AimeuL10n.text("获取最新条款", "Load latest terms")
        }
        return pendingConfirmation ? AimeuL10n.text("确认并继续", "Confirm and continue") : AimeuL10n.text("登录", "Sign In")
    }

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
                if pendingConfirmation {
                    Text(AimeuL10n.text("邮箱验证已通过，请确认最新条款。", "Email verified. Please confirm the latest terms."))
                        .font(AimeuTypography.body(metrics.font(15)))
                    Button(AimeuL10n.text("切换账号", "Switch account")) {
                        Task { await session.signOut() }
                    }.disabled(submitting || session.busy)
                } else {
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
                }

                if let msg = (!localTip.isEmpty ? localTip : session.lastError) {
                    Text(msg)
                        .font(AimeuTypography.footnote(metrics.font(13)))
                        .foregroundStyle(AimeuPalette.danger)
                        .padding(.horizontal, 4)
                }

                Button(primaryTitle) {
                    submitLogin()
                }
                .buttonStyle(AimeuPrimaryButtonStyle(height: metrics.controlHeight, fontSize: metrics.font(16)))
                .disabled(session.busy || submitting)
                .padding(.top, 4)

                // Single centered consent row below primary CTA
                HStack(alignment: .center, spacing: 8) {
                    Button {
                        AimeuHaptics.tap(.light)
                        if pendingConfirmation && displayedTerms == nil {
                            openLatestTerms()
                            return
                        }
                        agreedConsent.toggle()
                        acceptedTerms = agreedConsent ? displayedTerms : nil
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
                .disabled(submitting || session.busy)
            }
        }
    }

    private var termsSheetView: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text(AimeuL10n.isEnglish
                        ? "This confirmation covers the Terms of Service, Privacy Policy and Sensitive Data terms. Personal diaries and reminders stay on this device."
                        : Self.consolidatedConsentText)
                        .font(AimeuTypography.body(14.5))
                        .lineSpacing(4)
                        .foregroundStyle(AimeuPalette.secondaryInk)
                        .padding(14)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(AimeuPalette.coastalMist))

                    if let info = displayedTerms {
                        documentView(AimeuL10n.text("用户服务协议", "Terms of Service"), info.terms)
                        documentView(AimeuL10n.text("隐私政策", "Privacy Policy"), info.privacy)
                        documentView(AimeuL10n.text("敏感信息与体验优化条款", "Sensitive Data"), info.sensitive)
                    } else if loadingTerms {
                        HStack(spacing: 10) {
                            ProgressView()
                            Text(AimeuL10n.text("正在获取最新条款…", "Loading latest terms…"))
                                .font(AimeuTypography.footnote(14))
                                .foregroundStyle(AimeuPalette.mutedInk)
                        }
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical, 24)
                    } else {
                        VStack(spacing: 10) {
                            Text(AimeuL10n.text("暂时无法获取最新条款。", "Terms are unavailable."))
                                .font(AimeuTypography.body(14.5))
                                .foregroundStyle(AimeuPalette.secondaryInk)
                            Button(AimeuL10n.text("重新获取条款", "Retry")) {
                                Task { await loadTermsIfNeeded() }
                            }
                            .buttonStyle(.bordered)
                            .disabled(submitting)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 20)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 16)
            }
            .safeAreaInset(edge: .bottom) {
                VStack(spacing: 0) {
                    Divider()
                    Button(AimeuL10n.text("我知道了", "Got it")) {
                        showTermsSheet = false
                    }
                    .buttonStyle(AimeuPrimaryButtonStyle())
                    .padding(.horizontal, 20)
                    .padding(.top, 12)
                    .padding(.bottom, 12)
                }
                .background(.ultraThinMaterial)
            }
            .navigationTitle(AimeuL10n.text("用户协议与隐私条款", "Terms & Privacy"))
            .navigationBarTitleDisplayMode(.inline)
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    private func documentView(_ name: String, _ document: ConsentMetadata.Document) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 8) {
                Text(name)
                    .font(AimeuTypography.headline(15.5))
                    .foregroundStyle(AimeuPalette.ink)
                Spacer(minLength: 4)
                Text(document.version)
                    .font(AimeuTypography.caption(11.5).monospacedDigit())
                    .foregroundStyle(AimeuPalette.brandBlue)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(AimeuPalette.coastalMist))
            }
            if let text = document.text, !text.isEmpty {
                Text(text)
                    .font(AimeuTypography.body(14))
                    .lineSpacing(4)
                    .foregroundStyle(AimeuPalette.secondaryInk)
            } else {
                Text(AimeuL10n.text("当前为内测版本摘要确认，完整条款正文将在正式版（Gate 4）前随包内置。", "Beta summary confirmation. Full legal text will be bundled before Gate 4 release."))
                    .font(AimeuTypography.caption(12.5))
                    .lineSpacing(3)
                    .foregroundStyle(AimeuPalette.mutedInk)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.white))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1))
    }

    // MARK: - Actions

    private func openLatestTerms() {
        showTermsSheet = true
        Task { await loadTermsIfNeeded() }
    }

    /// A failed metadata request can be retried without replaying OTP verification or signing anything.
    @MainActor private func loadTermsIfNeeded() async {
        guard displayedTerms == nil, !loadingTerms, !submitting else { return }
        loadingTerms = true
        defer { loadingTerms = false }
        guard let info = try? await session.consentMetadata(),
              !Task.isCancelled, !submitting, displayedTerms == nil else { return }
        displayedTerms = info
        if pendingConfirmation {
            localTip = ""
            agreedConsent = false
            acceptedTerms = nil
        }
    }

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

        guard !submitting, !session.busy else { return }
        let resume = pendingConfirmation
        if resume && displayedTerms == nil {
            openLatestTerms()
            return
        }
        guard resume || (!cleanEmail.isEmpty && cleanCode.count >= 4) else {
            localTip = AimeuL10n.text("请填写邮箱与验证码", "Please enter email and verification code")
            return
        }
        guard agreedConsent else {
            localTip = AimeuL10n.text("请先勾选同意协议条款", "Please check the agreement box first")
            return
        }

        localTip = ""
        submitting = true
        Task { @MainActor in
            defer { submitting = false }
            if !resume {
                AimeuLocalPreferences.savedEmail = cleanEmail
                let ok = await session.verify(email: cleanEmail, code: cleanCode, invite: cleanInvite.isEmpty ? nil : cleanInvite)
                guard ok else { return }
                code = ""
            }

            if session.needsConsent {
                let latest: ConsentMetadata
                do { latest = try await session.consentMetadata() }
                catch {
                    guard session.phase == .onboarding else { return }
                    displayedTerms = nil
                    acceptedTerms = nil
                    agreedConsent = false
                    localTip = AimeuL10n.text("暂时无法获取最新条款，请稍后重试。", "Terms unavailable. Try again later.")
                    showTermsSheet = true
                    return
                }
                guard session.phase == .onboarding else { return }
                displayedTerms = latest
                guard acceptedTerms == latest else {
                    agreedConsent = false
                    acceptedTerms = nil
                    localTip = AimeuL10n.text("请阅读并勾选最新条款。", "Please review and accept the latest terms.")
                    showTermsSheet = true
                    return
                }
                guard await session.submitConsents(latest), !session.needsConsent else { return }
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
        nearby.close()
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

    static let consolidatedConsentText = "勾选后确认《用户服务协议》《隐私政策》和《敏感信息与体验优化条款》。个人日记和备忘仅保存在本机，换机不同步。"
}
