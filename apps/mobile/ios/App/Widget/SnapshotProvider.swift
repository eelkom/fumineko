import Foundation
import WidgetKit

struct SnapshotEntry: TimelineEntry {
    let date: Date
    /// 자료가 없으면 nil
    let day: WidgetDay?
    /// 날과 상관없는 자료(단골 여부, 시각 글, 잠긴 위젯 글). 자료가 없으면 nil
    var snapshot: WidgetSnapshot? = nil

    /// 단골 위젯이 이 시각에 잠겨 있는가. 자료가 없으면 빈 상태라 잠그지 않는다
    var locked: Bool { snapshot.map { !$0.isRegular(at: date) } ?? false }

    /// 단골 위젯의 예시. 늘 같은 날 저녁 6시이고 잠기지 않는다
    static func sample(locale: String) -> SnapshotEntry? {
        guard let snapshot = WidgetSnapshot.sample(locale: locale), let day = snapshot.days.first,
              let date = LocalDay.date(day.date, hour: 18, calendar: LocalDay.calendar) else { return nil }
        return SnapshotEntry(date: date, day: day, snapshot: snapshot)
    }

    /// 잠긴 위젯의 덮개 아래에 그릴 항목. 자기 기록이 비치지 않게 언제나 앱 언어의 예시다
    var underCover: SnapshotEntry? { snapshot.flatMap { SnapshotEntry.sample(locale: $0.locale) } }

    /// 위젯 추가 화면에 보일 항목. 단골 위젯은 잠겼거나 자료가 없으면 예시로 완성된 모습을 보인다.
    /// 앱 자료가 있으면 앱 언어, 없으면 기기 언어의 예시다
    static func preview(_ entry: SnapshotEntry, regularOnly: Bool, deviceLocale: String) -> SnapshotEntry {
        guard regularOnly, entry.day == nil || entry.locked else { return entry }
        return sample(locale: entry.snapshot?.locale ?? deviceLocale) ?? entry
    }
}

/// App Group 폴더의 자료를 읽어 지금과 그 뒤 로컬 자정마다(hourly면 한 시간마다), 단골이 끝나는 시각에 항목을 둔다.
/// 앱이 자료를 새로 쓰면 곧바로 다시 묻는다
struct SnapshotProvider: TimelineProvider {
    var hourly = false
    /// 단골만 쓰는 위젯인가(마당, 감정 달력, 편지)
    var regularOnly = false

    func placeholder(in context: Context) -> SnapshotEntry {
        SnapshotEntry(date: Date(), day: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (SnapshotEntry) -> Void) {
        let now = Date()
        let snapshot = WidgetSnapshot.load(from: Self.sharedFolder())
        let day = snapshot?.day(on: LocalDay.string(now, calendar: LocalDay.calendar))
        let entry = SnapshotEntry(date: now, day: day, snapshot: snapshot)
        guard context.isPreview else { return completion(entry) }
        completion(SnapshotEntry.preview(entry, regularOnly: regularOnly, deviceLocale: Bundle.widget.preferredLocalizations.first ?? "en"))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SnapshotEntry>) -> Void) {
        let snapshot = WidgetSnapshot.load(from: Self.sharedFolder())
        let items = WidgetTimeline.items(now: Date(), snapshot: snapshot, calendar: LocalDay.calendar, hourly: hourly)
        let entries = items.map { SnapshotEntry(date: $0.date, day: $0.day, snapshot: snapshot) }
        // 자료가 없으면 앱이 자료를 쓰며 다시 그리게 할 때까지 기다린다. 있으면 마지막 항목(마지막 날 다음 자정) 뒤에 다시 묻는다
        completion(Timeline(entries: entries, policy: snapshot == nil ? .never : .atEnd))
    }

    /// 앱과 함께 쓰는 폴더. App Group ID는 Info.plist `FuminekoAppGroup`(빌드 설정 `FUMINEKO_APP_GROUP`)이고 비어 있으면 nil이다
    static func sharedFolder() -> URL? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "FuminekoAppGroup") as? String, !group.isEmpty else { return nil }
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    }
}

/// 누르면 여는 앱 화면. 웹의 `platform/widgetLink`가 받는 주소와 같다
enum WidgetLink {
    static let today = URL(string: "fumineko://today")!
    static let report = URL(string: "fumineko://report")!
    /// 후미 탭(마당과 단골 안내)
    static let yard = URL(string: "fumineko://yard")!

    /// 잠긴 단골 위젯은 단골 혜택을 볼 수 있는 후미 탭을 연다
    static func regular(_ entry: SnapshotEntry, open url: URL) -> URL {
        entry.locked ? yard : url
    }
}
