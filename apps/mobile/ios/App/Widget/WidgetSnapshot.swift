import Foundation

/// 앱이 App Group 공유 폴더에 쓰는 위젯 자료. 모양의 정본은 `packages/contracts`의 `widget`이고 여기는 그것을 읽기만 한다.
/// 문구는 앱이 고른 언어로 이미 풀어 쓴 글이다. 한 줄 기록 글은 담기지 않는다.
struct WidgetSnapshot: Decodable, Equatable {
    /// `WIDGET_SNAPSHOT_VERSION`, `WIDGET_SNAPSHOT_FILE`과 같다
    static let supportedVersion = 1
    static let fileName = "widget.json"

    let version: Int
    let locale: String
    /// 앱을 연 날부터 날짜 순서로 이어진 날들(보통 14일)
    let days: [WidgetDay]

    /// 모르는 버전, 깨진 JSON, 빈 자료는 모두 자료 없음(nil)이다
    static func decode(_ data: Data) -> WidgetSnapshot? {
        struct Header: Decodable { let version: Int }
        guard let header = try? JSONDecoder().decode(Header.self, from: data), header.version == supportedVersion,
              let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: data), !snapshot.days.isEmpty
        else { return nil }
        return snapshot
    }

    /// 공유 폴더의 자료. 폴더가 없거나(App Group 미설정) 파일이 없으면 nil이다
    static func load(from folder: URL?) -> WidgetSnapshot? {
        guard let folder, let data = try? Data(contentsOf: folder.appendingPathComponent(fileName)) else { return nil }
        return decode(data)
    }

    var lastDate: String { days[days.count - 1].date }

    /// 기기 로컬 날짜(`YYYY-MM-DD`)의 자료. 첫날보다 앞이면 첫날, 마지막 날을 지났으면 마지막 날에 머문다
    func day(on date: String) -> WidgetDay {
        if let day = days.first(where: { $0.date == date }) { return day }
        return date < days[0].date ? days[0] : days[days.count - 1]
    }
}

struct WidgetDay: Decodable, Equatable {
    let date: String
    let fumi: Fumi
    let week: Week
    let month: Month
    let letter: Letter

    struct Fumi: Decodable, Equatable {
        enum State: String, Decodable { case waiting, sent, rested }
        let state: State
        let stamp: WidgetStamp
        let length: String
        let status: String
        let bubble: String
        /// 허리 우표 무늬. 엉덩이 쪽부터 머리 쪽까지
        let band: [String]
    }

    struct Week: Decodable, Equatable {
        let title: String
        let subtitle: String
        let days: [Cell]
    }

    struct Month: Decodable, Equatable {
        let title: String
        let subtitle: String
        /// 일요일부터 이레의 짧은 요일
        let weekdays: [String]
        let leadingBlanks: Int
        let days: [Cell]
    }

    struct Letter: Decodable, Equatable {
        let date: String
        let body: String
        let sign: String
        let off: Bool
    }

    struct Cell: Decodable, Equatable {
        let date: String
        let day: Int
        let weekday: String
        let stamp: WidgetStamp
        let today: Bool
    }
}

/// 우표 종류. 기분 우표, 달 우표, 빈 우표 틀, 우표 없이 날짜만
enum WidgetStamp: String, Decodable {
    case mood1, mood2, mood3, mood4, mood5, rest, frame, blank
}

enum LocalDay {
    /// 기기 로컬 날짜. 웹의 `localDate`와 같은 `YYYY-MM-DD`
    static func string(_ date: Date, calendar: Calendar) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}
