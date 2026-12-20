import Foundation
import Combine
import CoreMotion
import QuartzCore
import UIKit

/// Streams smooth, battery-friendly phone tilt values (-1...1) for depth parallax
/// across S3 Meet Xiaojing (native) and S6 Living Room (via WKWebView bridge).
@MainActor
final class HandheldMotionManager: ObservableObject {
    @Published private(set) var nx: Double = 0
    @Published private(set) var ny: Double = 0
    @Published private(set) var lift: Double = 0

    var onUpdate: ((Double, Double, Double) -> Void)?

    private let motionManager = CMMotionManager()
    private var basePitch: Double?
    private var lastDispatchTime: TimeInterval = 0
    private var neutralGravity: Double?
    private var roomOrientation: UIInterfaceOrientation = .unknown
    private var roomPosition = 0.0
    private var roomSent = 0.0

    /// S6 uses gravity along the screen's horizontal axis. Euler roll becomes
    /// discontinuous when the phone is held nearly upright. S3 keeps start().
    func startRoom(orientation: @escaping () -> UIInterfaceOrientation) {
        guard !UIAccessibility.isReduceMotionEnabled, motionManager.isDeviceMotionAvailable else {
            stop()
            return
        }
        guard !motionManager.isDeviceMotionActive else { return }
        motionManager.deviceMotionUpdateInterval = 1.0 / 30.0
        motionManager.startDeviceMotionUpdates(to: .main) { [weak self] motion, _ in
            guard let self, let motion, self.motionManager.isDeviceMotionActive else { return }
            let layout = orientation()
            let g = motion.gravity
            let horizontal: Double
            switch layout {
            case .landscapeLeft: horizontal = g.y
            case .landscapeRight: horizontal = -g.y
            case .portraitUpsideDown: horizontal = -g.x
            default: horizontal = g.x
            }
            guard let neutral = self.neutralGravity, self.roomOrientation == layout else {
                self.roomOrientation = layout
                self.neutralGravity = horizontal
                self.roomPosition = 0
                self.roomSent = 0
                self.onUpdate?(0, 0, 0)
                return
            }
            // Centred dead zone ~1.2°, full travel ~14° from the initial hold.
            let delta = horizontal - neutral
            let amount = min(1.0, max(0.0, (abs(delta) - 0.021) / 0.221))
            let target = delta < 0 ? -amount : amount
            self.roomPosition += (target - self.roomPosition) * 0.25
            if abs(self.roomPosition - target) < 0.001 { self.roomPosition = target }
            let settled = self.roomPosition == 0 || abs(self.roomPosition) == 1
            guard self.roomPosition != self.roomSent,
                  settled || abs(self.roomPosition - self.roomSent) >= 0.002 else { return }
            self.roomSent = self.roomPosition
            self.onUpdate?(self.roomPosition, 0, 0)
        }
    }

    func start() {
        guard !UIAccessibility.isReduceMotionEnabled else {
            reset()
            return
        }
        guard motionManager.isDeviceMotionAvailable else { return }
        guard !motionManager.isDeviceMotionActive else { return }

        motionManager.deviceMotionUpdateInterval = 1.0 / 30.0
        motionManager.startDeviceMotionUpdates(to: .main) { [weak self] motion, _ in
            guard let self, let motion else { return }
            let pitch = motion.attitude.pitch
            let roll = motion.attitude.roll
            if self.basePitch == nil {
                self.basePitch = pitch
            } else if let currentBase = self.basePitch {
                self.basePitch = currentBase + (pitch - currentBase) * 0.015
            }

            let targetX = max(-1.0, min(1.0, roll / 0.38))
            let targetY = max(-1.0, min(1.0, (pitch - (self.basePitch ?? pitch)) / 0.32))
            let targetZ = max(-1.0, min(1.0, motion.userAcceleration.z / 0.65))

            self.nx += (targetX - self.nx) * 0.14
            self.ny += (targetY - self.ny) * 0.14
            self.lift += (targetZ - self.lift) * 0.16
            self.lift *= 0.94

            let now = CACurrentMediaTime()
            if now - self.lastDispatchTime >= 1.0 / 32.0 {
                self.lastDispatchTime = now
                self.onUpdate?(self.nx, self.ny, self.lift)
            }
        }
    }

    func stop() {
        if motionManager.isDeviceMotionActive {
            motionManager.stopDeviceMotionUpdates()
        }
        reset()
    }

    private func reset() {
        neutralGravity = nil
        roomPosition = 0
        roomSent = 0
        basePitch = nil
        nx = 0
        ny = 0
        lift = 0
        onUpdate?(0, 0, 0)
    }
}
