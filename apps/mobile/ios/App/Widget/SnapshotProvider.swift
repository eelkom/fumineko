import Foundation
import WidgetKit

struct SnapshotEntry: TimelineEntry {
    let date: Date
    /// 자료가 없으면 nil
    let day: WidgetDay?
}

/// App Group 폴더의 자료를 읽어 지금과 그 뒤 로컬 자정마다 항목을 둔다. 앱이 자료를 새로 쓰면 곧바로 다시 묻는다
struct SnapshotProvider: TimelineProvider {
    func placeholder(in context: Context) -> SnapshotEntry {
        SnapshotEntry(date: Date(), day: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (SnapshotEntry) -> Void) {
        let now = Date()
        let day = WidgetSnapshot.load(from: Self.sharedFolder())?.day(on: LocalDay.string(now, calendar: LocalDay.calendar))
        completion(SnapshotEntry(date: now, day: day))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SnapshotEntry>) -> Void) {
        let snapshot = WidgetSnapshot.load(from: Self.sharedFolder())
        let items = WidgetTimeline.items(now: Date(), snapshot: snapshot, calendar: LocalDay.calendar)
        let entries = items.map { SnapshotEntry(date: $0.date, day: $0.day) }
        // 자료가 없으면 앱이 자료를 쓰며 다시 그리게 할 때까지 기다린다. 있으면 마지막 항목(마지막 날 다음 자정) 뒤에 다시 묻는다
        completion(Timeline(entries: entries, policy: snapshot == nil ? .never : .atEnd))
    }

    /// 앱과 함께 쓰는 폴더. App Group ID는 Info.plist `FuminekoAppGroup`(빌드 설정 `FUMINEKO_APP_GROUP`)이고 비어 있으면 nil이다
    static func sharedFolder() -> URL? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "FuminekoAppGroup") as? String, !group.isEmpty else { return nil }
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    }
}
