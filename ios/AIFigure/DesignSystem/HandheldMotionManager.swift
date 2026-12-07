import Foundation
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
        basePitch = nil
        nx = 0
        ny = 0
        lift = 0
        onUpdate?(0, 0, 0)
    }
}
