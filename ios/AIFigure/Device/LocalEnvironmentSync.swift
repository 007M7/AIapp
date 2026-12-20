import Foundation
import CoreLocation
import Combine

/// Coarse city-level location & weather sync for the living room window.
/// Throttled to once every 30 minutes via timestamp comparison (no polling timers).
@MainActor final class LocalEnvironmentSync: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var weather: String
    @Published private(set) var source: String

    private let manager = CLLocationManager()
    private let defaults = UserDefaults.standard
    private let weatherKey = "aimeu.env.weather.v1"
    private let updatedAtKey = "aimeu.env.updatedAt.v1"
    private let refreshInterval: TimeInterval = 1800
    private var inFlight = false
    private var lastFetchAt: Date?

    var currentMinute: Int {
        let comps = Calendar.current.dateComponents([.hour, .minute], from: Date())
        return (comps.hour ?? 12) * 60 + (comps.minute ?? 0)
    }

    override init() {
        let cached = defaults.string(forKey: weatherKey)
        if let cached, Self.validWeathers.contains(cached) {
            self.weather = cached
            self.source = "cached"
        } else {
            self.weather = "clear"
            self.source = "fallback"
        }
        let ts = defaults.double(forKey: updatedAtKey)
        if ts > 0 {
            self.lastFetchAt = Date(timeIntervalSince1970: ts)
        }
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyThreeKilometers
    }

    func refreshIfNeeded(force: Bool = false) {
        guard !inFlight else { return }
        if !force, let last = lastFetchAt, Date().timeIntervalSince(last) < refreshInterval {
            return
        }
        switch manager.authorizationStatus {
        case .notDetermined:
            manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways:
            inFlight = true
            manager.requestLocation()
        case .denied, .restricted:
            if source != "cached" { source = "fallback" }
        @unknown default:
            if source != "cached" { source = "fallback" }
        }
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor [weak self] in
            guard let self else { return }
            if status == .authorizedWhenInUse || status == .authorizedAlways {
                self.refreshIfNeeded(force: true)
            }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let loc = locations.last else { return }
        let lat = loc.coordinate.latitude
        let lon = loc.coordinate.longitude
        Task { @MainActor [weak self] in
            await self?.fetchWeather(latitude: lat, longitude: lon)
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor [weak self] in
            guard let self else { return }
            self.inFlight = false
            if self.source != "cached" && self.source != "location" {
                self.source = "fallback"
            }
        }
    }

    private func fetchWeather(latitude: Double, longitude: Double) async {
        defer { inFlight = false }
        let latStr = String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), latitude)
        let lonStr = String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), longitude)
        guard let url = URL(string: "https://api.open-meteo.com/v1/forecast?latitude=\(latStr)&longitude=\(lonStr)&current=weather_code&timezone=auto") else {
            return
        }
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else { return }
            guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let current = json["current"] as? [String: Any],
                  let code = (current["weather_code"] as? NSNumber)?.intValue else {
                return
            }
            let mapped = Self.mapWMOCode(code)
            weather = mapped
            source = "location"
            let now = Date()
            lastFetchAt = now
            defaults.set(mapped, forKey: weatherKey)
            defaults.set(now.timeIntervalSince1970, forKey: updatedAtKey)
        } catch {
            // Keep cached or fallback value without blocking the room.
        }
    }

    static let validWeathers: Set<String> = [
        "clear", "cloudy", "overcast", "fog", "drizzle", "rain", "storm", "snow",
    ]

    /// Maps WMO weather interpretation codes (0..99) to Aimeu's 8 confirmed weather keys.
    static func mapWMOCode(_ code: Int) -> String {
        switch code {
        case 0, 1: return "clear"
        case 2: return "cloudy"
        case 3: return "overcast"
        case 45, 48: return "fog"
        case 51, 53, 55, 56, 57: return "drizzle"
        case 61, 63, 65, 66, 67, 80, 81, 82: return "rain"
        case 71, 73, 75, 77, 85, 86: return "snow"
        case 95, 96, 99: return "storm"
        default: return "clear"
        }
    }
}
