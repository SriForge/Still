import AlarmKit
import Foundation
import SwiftUI

@available(iOS 26.1, *)
struct StillAlarmMetadata: AlarmMetadata {}

@available(iOS 26.1, *)
enum StillAlarmService {
    static let sessionID = UUID(uuid: (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1))
    static let testID = UUID(uuid: (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2))

    static func cancel(_ id: UUID) throws {
        if try AlarmManager.shared.alarms.contains(where: { $0.id == id }) {
            try AlarmManager.shared.cancel(id: id)
        }
    }

    static func sync(deadline: Double?, mode: String, enabled: Bool) async throws {
        let existing = try AlarmManager.shared.alarms.first { $0.id == sessionID }
        guard enabled else {
            try cancel(sessionID)
            return
        }
        guard let deadline else {
            // A foreground tick clears the timer at expiry. Keep its alarm until
            // the person presses Stop, including when returning from the lock screen.
            if let existing, case .fixed(let date) = existing.schedule, date <= Date() { return }
            try cancel(sessionID)
            return
        }
        let date = Date(timeIntervalSince1970: deadline / 1000)
        guard date > Date() else { return }
        if let existing, case .fixed(let oldDate) = existing.schedule, oldDate == date { return }
        try cancel(sessionID)
        try await schedule(id: sessionID, date: date, mode: mode)
    }

    static func schedule(id: UUID, date: Date, mode: String) async throws {
        guard AlarmManager.shared.authorizationState == .authorized else {
            throw NSError(domain: "StillAlarm", code: 1, userInfo: [NSLocalizedDescriptionKey: "Allow Alarms for Still in device Settings to hear lock-screen completion alarms."])
        }
        let title: LocalizedStringResource = mode == "focus" ? "Focus complete" : mode == "short" ? "Short break complete" : "Long break complete"
        let attributes = AlarmAttributes<StillAlarmMetadata>(
            presentation: AlarmPresentation(alert: .init(title: title)),
            tintColor: .green
        )
        _ = try await AlarmManager.shared.schedule(id: id, configuration: .alarm(
            schedule: .fixed(date), attributes: attributes,
            sound: .named("completion-marimba.wav")
        ))
    }

    static func stopRinging() throws {
        for alarm in try AlarmManager.shared.alarms where alarm.id == sessionID || alarm.id == testID {
            if alarm.state == .alerting { try AlarmManager.shared.stop(id: alarm.id) }
        }
    }

    static func isRinging() throws -> Bool {
        try AlarmManager.shared.alarms.contains {
            ($0.id == sessionID || $0.id == testID) && $0.state == .alerting
        }
    }
}
