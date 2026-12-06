import ExpoModulesCore
import AlarmKit

public class StillAlarmModule: Module {
    public func definition() -> ModuleDefinition {
        Name("StillAlarm")
        Constant("supported") {
            if #available(iOS 26.1, *) { return true }
            return false
        }
        AsyncFunction("requestPermission") { () async throws -> Bool in
            if #available(iOS 26.1, *) {
                return try await AlarmManager.shared.requestAuthorization() == .authorized
            }
            return false
        }
        AsyncFunction("authorized") { () -> Bool in
            if #available(iOS 26.1, *) { return AlarmManager.shared.authorizationState == .authorized }
            return false
        }
        AsyncFunction("sync") { (deadline: Double?, mode: String, enabled: Bool) async throws in
            if #available(iOS 26.1, *) {
                try await StillAlarmService.sync(deadline: deadline, mode: mode, enabled: enabled)
            }
        }
        AsyncFunction("test") { () async throws in
            if #available(iOS 26.1, *) {
                try StillAlarmService.cancel(StillAlarmService.testID)
                try await StillAlarmService.schedule(id: StillAlarmService.testID, date: Date().addingTimeInterval(10), mode: "focus")
            }
        }
        AsyncFunction("stop") { () throws in
            if #available(iOS 26.1, *) { try StillAlarmService.stopRinging() }
        }
        AsyncFunction("isRinging") { () throws -> Bool in
            if #available(iOS 26.1, *) { return try StillAlarmService.isRinging() }
            return false
        }
    }
}
