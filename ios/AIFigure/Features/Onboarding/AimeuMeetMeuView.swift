import SwiftUI

// MARK: - S2: Meet meu (Variant A halo + single-line bilingual slogan + tap wink -> 3-bubble card)

struct AimeuMeetMeuView: View {
    let onContinue: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    @State private var heroEntered = false
    @State private var isWinking = false
    @State private var showCard = false
    @State private var bubbleStep = 0

    var body: some View {
        GeometryReader { proxy in
            let formFactor = AimeuFormFactor.detect(size: proxy.size, horizontalSizeClass: horizontalSizeClass)
            let metrics = AimeuAdaptiveMetrics(formFactor: formFactor, size: proxy.size)

            ZStack {
                Color.white.ignoresSafeArea()

                if metrics.usesSplitEditorial && showCard {
                    HStack(spacing: metrics.scaled(48)) {
                        VStack(spacing: metrics.scaled(16)) {
                            meuHeroStage(metrics: metrics, compact: false)
                        }
                        .frame(maxWidth: .infinity)

                        brandChatCard(metrics: metrics)
                            .frame(width: min(metrics.scaled(430), proxy.size.width * 0.48))
                            .transition(.move(edge: .trailing).combined(with: .opacity))
                    }
                    .frame(maxWidth: metrics.splitContainerWidth)
                    .padding(.horizontal, metrics.horizontalPadding)
                } else if showCard {
                    ScrollView(.vertical, showsIndicators: false) {
                        VStack(spacing: metrics.scaled(14)) {
                            meuHeroStage(metrics: metrics, compact: true)
                            brandChatCard(metrics: metrics)
                                .frame(maxWidth: min(proxy.size.width - 36, metrics.scaled(430)))
                                .transition(.move(edge: .bottom).combined(with: .opacity))
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.horizontal, metrics.horizontalPadding)
                        .padding(.top, metrics.scaled(12))
                        .padding(.bottom, metrics.scaled(20))
                    }
                } else {
                    VStack(spacing: metrics.scaled(20)) {
                        Spacer(minLength: 24)
                        meuHeroStage(metrics: metrics, compact: false)
                        Spacer(minLength: 40)
                    }
                    .padding(.horizontal, metrics.horizontalPadding)
                    .padding(.bottom, metrics.scaled(18))
                }
            }
            .contentShape(Rectangle())
            .onTapGesture {
                triggerCardReveal()
            }
        }
        .onAppear {
            if reduceMotion {
                heroEntered = true
            } else {
                withAnimation(.spring(response: 0.55, dampingFraction: 0.82)) {
                    heroEntered = true
                }
            }
        }
    }

    @ViewBuilder
    private func meuHeroStage(metrics: AimeuAdaptiveMetrics, compact: Bool) -> some View {
        let bubbleDim = (compact ? 128 : 196) * metrics.layoutScale
        let figureWidth = (compact ? 94 : 148) * metrics.layoutScale

        ZStack {
            Circle()
                .fill(
                    RadialGradient(
                        colors: [AimeuPalette.skyAccent.opacity(0.24), AimeuPalette.coastalMist.opacity(0.55), .clear],
                        center: .center,
                        startRadius: 12,
                        endRadius: bubbleDim * 0.62
                    )
                )
                .frame(width: bubbleDim, height: bubbleDim)

            AimeuBundleImage(filename: "meu-body-clean.png", contentMode: .fit)
                .frame(width: figureWidth)
                .overlay(meuEyes(scale: (compact ? 0.64 : 1.0) * metrics.layoutScale))
                .shadow(color: Color(hex: 0x3A83E8).opacity(0.14), radius: 14, x: 0, y: 8)
        }
        .scaleEffect(heroEntered ? 1.0 : 0.88)
        .opacity(heroEntered ? 1.0 : 0)

        if !compact {
            AimeuBundleImage(filename: "aimeu-meu-lettering-tight.png", contentMode: .fit)
                .frame(height: 38 * metrics.layoutScale)
                .opacity(heroEntered ? 1 : 0)

            HStack(spacing: 10 * metrics.layoutScale) {
                Text(AimeuL10n.sloganLead)
                    .foregroundStyle(AimeuPalette.ink)
                Text(AimeuL10n.sloganSub)
                    .foregroundStyle(AimeuPalette.brandBlue)
            }
            .font(AimeuTypography.slogan(metrics.sloganFontSize))
            .lineLimit(1)
            .minimumScaleFactor(0.72)
            .padding(.horizontal, 16)
            .opacity(heroEntered ? 1 : 0)
        }
    }

    @ViewBuilder
    private func meuEyes(scale: CGFloat) -> some View {
        let eyeSize = 6.0 * scale * (heroEntered ? 1 : 1)
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            // Left eye
            Circle()
                .fill(AimeuPalette.ink)
                .frame(width: eyeSize, height: eyeSize)
                .position(x: w * 0.425, y: h * 0.485)

            // Right eye (circle or playful curved wink arc)
            if isWinking {
                Path { path in
                    let cx = w * 0.575
                    let cy = h * 0.488
                    let halfW = eyeSize * 0.85
                    path.move(to: CGPoint(x: cx - halfW, y: cy + eyeSize * 0.15))
                    path.addQuadCurve(
                        to: CGPoint(x: cx + halfW, y: cy + eyeSize * 0.15),
                        control: CGPoint(x: cx, y: cy - eyeSize * 0.75)
                    )
                }
                .stroke(AimeuPalette.ink, style: StrokeStyle(lineWidth: 2.2 * scale, lineCap: .round))
            } else {
                Circle()
                    .fill(AimeuPalette.ink)
                    .frame(width: eyeSize, height: eyeSize)
                    .position(x: w * 0.575, y: h * 0.485)
            }
        }
        .allowsHitTesting(false)
    }

    private func brandChatCard(metrics: AimeuAdaptiveMetrics) -> some View {
        let t = metrics.typeScale

        return VStack(spacing: 0) {
            // Card top bar
            HStack {
                HStack(spacing: 8 * t) {
                    Circle()
                        .fill(Color(hex: 0x34C759))
                        .frame(width: 7 * t, height: 7 * t)
                        .shadow(color: Color(hex: 0x34C759).opacity(0.35), radius: 3)
                    Text(AimeuL10n.text("你好，我是 meu", "Hi, I'm meu."))
                        .font(AimeuTypography.headline(16.5 * t))
                        .foregroundStyle(AimeuPalette.ink)
                }
                Spacer()
                Text("AIMEU")
                    .font(AimeuTypography.caption(10.5 * t))
                    .foregroundStyle(AimeuPalette.mutedInk)
            }
            .padding(.horizontal, 18 * t)
            .padding(.vertical, 14 * t)
            .background(Color.white.opacity(0.95))

            Divider().overlay(AimeuPalette.hairline)

            VStack(alignment: .leading, spacing: 10 * t) {
                if bubbleStep >= 1 {
                    HStack(alignment: .top, spacing: 10 * t) {
                        AimeuBundleImage(filename: "aimeu-icon-1024.png", contentMode: .fit)
                            .frame(width: 30 * t, height: 30 * t)
                            .clipShape(RoundedRectangle(cornerRadius: 10 * t, style: .continuous))
                        bubbleText(
                            AimeuL10n.text(
                                "我是 Aimeu 的吉祥物 meu。比起呆在手机屏幕里，我们更想把这份陪伴，真正带到你的身边。",
                                "I'm meu, Aimeu's mascot. More than living inside a phone, we want to bring real companionship beside you."
                            ),
                            highlighted: false,
                            scale: t
                        )
                    }
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
                }
                if bubbleStep >= 2 {
                    bubbleText(
                        AimeuL10n.text(
                            "我们一直相信，被好好听见本身就有力量——陪在你身边，也正是为了让你更好地做自己。",
                            "We believe being truly heard carries quiet strength—staying by your side so you can simply be yourself."
                        ),
                        highlighted: false,
                        scale: t
                    )
                    .padding(.leading, 40 * t)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
                }
                if bubbleStep >= 3 {
                    bubbleText(
                        AimeuL10n.text(
                            "我已经介绍完自己啦，现在让我先认识你吧。",
                            "That's enough about me—now let me get to know you first."
                        ),
                        highlighted: true,
                        scale: t
                    )
                    .padding(.leading, 40 * t)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
                }
            }
            .padding(16 * t)

            Button(AimeuL10n.text("继续", "Continue")) {
                onContinue()
            }
            .buttonStyle(AimeuPrimaryButtonStyle(height: 50 * t, fontSize: 16 * t))
            .padding(.horizontal, 16 * t)
            .padding(.bottom, 16 * t)
        }
        .background(
            RoundedRectangle(cornerRadius: 28 * t, style: .continuous)
                .fill(Color(hex: 0xF8FBFF).opacity(0.95))
        )
        .clipShape(RoundedRectangle(cornerRadius: 28 * t, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 28 * t, style: .continuous)
                .strokeBorder(AimeuPalette.subtleStroke, lineWidth: 1)
        )
        .shadow(color: AimeuPalette.ink.opacity(0.10), radius: 24, x: 0, y: 12)
    }

    private func bubbleText(_ text: String, highlighted: Bool, scale: CGFloat) -> some View {
        Text(text)
            .font(AimeuTypography.body(14 * scale))
            .lineSpacing(3 * scale)
            .foregroundStyle(highlighted ? Color(hex: 0x154386) : AimeuPalette.ink)
            .padding(.horizontal, 14 * scale)
            .padding(.vertical, 10 * scale)
            .background(
                RoundedRectangle(cornerRadius: 16 * scale, style: .continuous)
                    .fill(highlighted ? AimeuPalette.coastalMist : Color.white)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16 * scale, style: .continuous)
                    .strokeBorder(highlighted ? AimeuPalette.skyAccent.opacity(0.32) : AimeuPalette.hairline, lineWidth: 1)
            )
    }

    private func triggerCardReveal() {
        guard !showCard else { return }
        AimeuHaptics.tap(.light)
        withAnimation(reduceMotion ? nil : .spring(response: 0.45, dampingFraction: 0.84)) {
            isWinking = true
            showCard = true
            bubbleStep = reduceMotion ? 3 : 1
        }
        if !reduceMotion {
            Task {
                try? await Task.sleep(nanoseconds: 240_000_000)
                withAnimation(.easeOut(duration: 0.25)) { bubbleStep = 2 }
                try? await Task.sleep(nanoseconds: 260_000_000)
                withAnimation(.easeOut(duration: 0.25)) { bubbleStep = 3 }
            }
        }
    }
}

// MARK: - Profile Setup: Nickname + Frameless 3-Column Birthday Wheel (Band Computed Locally)

struct AimeuProfileSetupView: View {
    @EnvironmentObject private var session: AuthSessionStore
    let onCompleted: (String, String) -> Void

    @State private var userName = ""
    @State private var birthYear = 2000
    @State private var birthMonth = 1
    @State private var birthDay = 1
    @State private var localError = ""
    @FocusState private var nameFocused: Bool

    private var today: DateComponents {
        Calendar.current.dateComponents([.year, .month, .day], from: Date())
    }

    private var currentYear: Int { today.year ?? 2026 }
    private var maxMonth: Int { birthYear == currentYear ? (today.month ?? 12) : 12 }
    private var maxDay: Int {
        let comps = DateComponents(year: birthYear, month: birthMonth, day: 1)
        guard let date = Calendar.current.date(from: comps),
              let range = Calendar.current.range(of: .day, in: .month, for: date) else { return 30 }
        let baseMax = range.count
        if birthYear == currentYear && birthMonth == (today.month ?? 12) {
            return min(baseMax, today.day ?? baseMax)
        }
        return baseMax
    }

    private var formattedBirthDate: String {
        String(format: "%04d-%02d-%02d", birthYear, birthMonth, birthDay)
    }

    private var computedAgeBand: String {
        let cal = Calendar.current
        guard let dob = cal.date(from: DateComponents(year: birthYear, month: birthMonth, day: birthDay)) else {
            return "adult"
        }
        let age = cal.dateComponents([.year], from: dob, to: Date()).year ?? 18
        if age >= 18 { return "adult" }
        if age >= 14 { return "14to17" }
        return "under14"
    }

    var body: some View {
        AimeuOnboardingScaffold { metrics in
            VStack(spacing: metrics.scaled(12)) {
                AimeuBundleImage(filename: "aimeu-icon-1024.png", contentMode: .fit)
                    .frame(width: metrics.scaled(58), height: metrics.scaled(58))
                    .clipShape(RoundedRectangle(cornerRadius: metrics.scaled(16), style: .continuous))
                    .shadow(color: AimeuPalette.brandBlue.opacity(0.18), radius: 10, x: 0, y: 5)
                Text(AimeuL10n.text("先认识一下你", "Nice to meet you"))
                    .font(AimeuTypography.title(metrics.font(26)))
                    .foregroundStyle(AimeuPalette.ink)
            }
            .padding(.top, 12)
        } content: { metrics in
            VStack(alignment: .leading, spacing: metrics.scaled(18)) {
                AimeuFieldContainer(label: AimeuL10n.text("怎么称呼你", "What should we call you?"), isFocused: nameFocused, scale: metrics.typeScale) {
                    HStack {
                        TextField(AimeuL10n.text("输入你的昵称（1–10 字）", "Enter your name (1–10 chars)"), text: $userName)
                            .focused($nameFocused)
                            .onChange(of: userName) { newVal in
                                if newVal.count > 10 { userName = String(newVal.prefix(10)) }
                            }
                        Text("\(userName.count)/10")
                            .font(AimeuTypography.caption(metrics.font(11)).monospacedDigit())
                            .foregroundStyle(AimeuPalette.mutedInk)
                    }
                }

                VStack(alignment: .leading, spacing: 8 * metrics.typeScale) {
                    HStack {
                        Text(AimeuL10n.text("出生日期", "Date of Birth"))
                            .font(AimeuTypography.caption(metrics.font(12.5)))
                            .foregroundStyle(AimeuPalette.secondaryInk)
                        Spacer()
                        Text(formattedBirthDate)
                            .font(AimeuTypography.caption(metrics.font(12)).monospacedDigit())
                            .foregroundStyle(AimeuPalette.brandBlue)
                            .padding(.horizontal, 10 * metrics.typeScale)
                            .padding(.vertical, 4 * metrics.typeScale)
                            .background(Capsule().fill(AimeuPalette.coastalMist))
                    }
                    .padding(.horizontal, 4)

                    // Frameless open 3-column wheel picker
                    HStack(spacing: 0) {
                        Picker(AimeuL10n.text("年份", "Year"), selection: $birthYear) {
                            ForEach(1950...currentYear, id: \.self) { year in
                                Text(AimeuL10n.isEnglish ? "\(year)" : "\(year) 年")
                                    .font(AimeuTypography.body(metrics.font(16)).monospacedDigit())
                                    .tag(year)
                            }
                        }
                        .pickerStyle(.wheel)

                        Picker(AimeuL10n.text("月份", "Month"), selection: $birthMonth) {
                            ForEach(1...maxMonth, id: \.self) { month in
                                Text(AimeuL10n.isEnglish ? Calendar.current.shortMonthSymbols[month - 1] : String(format: "%02d 月", month))
                                    .font(AimeuTypography.body(metrics.font(16)).monospacedDigit())
                                    .tag(month)
                            }
                        }
                        .pickerStyle(.wheel)

                        Picker(AimeuL10n.text("日期", "Day"), selection: $birthDay) {
                            ForEach(1...maxDay, id: \.self) { day in
                                Text(AimeuL10n.isEnglish ? String(format: "%02d", day) : String(format: "%02d 日", day))
                                    .font(AimeuTypography.body(metrics.font(16)).monospacedDigit())
                                    .tag(day)
                            }
                        }
                        .pickerStyle(.wheel)
                    }
                    .frame(height: 164 * metrics.typeScale)
                    .onChange(of: birthYear) { _ in clampDate() }
                    .onChange(of: birthMonth) { _ in clampDate() }
                }

                if let tip = (!localError.isEmpty ? localError : session.lastError) {
                    Text(tip)
                        .font(AimeuTypography.footnote(metrics.font(13)))
                        .foregroundStyle(AimeuPalette.danger)
                }

                Button(session.busy ? AimeuL10n.text("保存中…", "Saving…") : AimeuL10n.text("继续", "Continue")) {
                    submit()
                }
                .buttonStyle(AimeuPrimaryButtonStyle(height: metrics.controlHeight, fontSize: metrics.font(16)))
                .disabled(session.busy)
            }
        }
    }

    private func clampDate() {
        if birthMonth > maxMonth { birthMonth = maxMonth }
        if birthDay > maxDay { birthDay = maxDay }
    }

    private func submit() {
        let trimmed = userName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, trimmed.count <= 10 else {
            localError = AimeuL10n.text("请填写 1–10 字昵称", "Please enter 1–10 characters")
            return
        }
        localError = ""
        let birthString = formattedBirthDate
        let band = computedAgeBand
        AimeuLocalPreferences.birthDate = birthString

        Task {
            let ageOk = await session.submitAge(band)
            guard ageOk else { return }
            let defaultHer = "meu"  // meu-first: the companion introduced in onboarding is meu, never Xiaojing
            let profileOk = await session.submitProfile(userName: trimmed, herName: defaultHer, characterId: AimeuCharacterID.meu)
            if profileOk {
                onCompleted(trimmed, band)
            }
        }
    }
}
