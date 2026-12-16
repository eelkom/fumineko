import Foundation

/// 앱이 App Group 공유 폴더에 쓰는 위젯 자료. 모양의 정본은 `packages/contracts`의 `widget`이고 여기는 그것을 읽기만 한다.
/// 문구는 앱이 고른 언어로 이미 풀어 쓴 글이다. 한 줄 기록 글은 담기지 않는다.
struct WidgetSnapshot: Decodable, Equatable {
    let version: Int
    let locale: String
    /// 단골인가와, 갱신하지 않는 단골이 끝나는 ISO 시각(갱신되거나 평생이면 nil)
    let dangol: Dangol
    /// 마당 위젯 캡션의 머리 글, 집 간판 글, 0시부터 23시까지의 시각 글
    let yard: YardText
    /// 잠긴 위젯의 위젯 이름과 두 줄
    let lock: Lock
    /// 앱을 연 날부터 날짜 순서로 이어진 날들(보통 14일)
    let days: [WidgetDay]

    struct Dangol: Decodable, Equatable {
        let regular: Bool
        let until: String?
    }

    struct YardText: Decodable, Equatable {
        let label: String
        /// 간판 글이 없는 예전 자료면 nil이고, 하늘 그림의 간판을 그대로 둔다
        let home: String?
        let hours: [String]
    }

    struct Lock: Decodable, Equatable {
        let yard: String
        let calendar: String
        let letter: String
        let body: String
        let action: String
    }

    /// 단골이 끝나는 시각. 없거나 읽을 수 없으면 nil
    var untilDate: Date? {
        guard let until = dangol.until else { return nil }
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return fractional.date(from: until) ?? ISO8601DateFormatter().date(from: until)
    }

    /// 그 시각에 단골 위젯(마당, 감정 달력, 편지)이 열려 있는가. 단골이 끝나는 시각부터는 앱을 열지 않아도 잠근다.
    /// 끝나는 시각을 읽지 못하면 앱이 단골이라 한 대로 둔다
    func isRegular(at date: Date) -> Bool {
        guard dangol.regular else { return false }
        guard let until = untilDate else { return true }
        return date < until
    }

    /// 그 시각의 캡션 시각 글. 시각 글이 모자라면 빈 글이다
    func hourText(at date: Date, calendar: Calendar) -> String {
        let hour = calendar.component(.hour, from: date)
        return yard.hours.indices.contains(hour) ? yard.hours[hour] : ""
    }

    /// 모르는 버전, 깨진 JSON, 빈 자료는 모두 자료 없음(nil)이다
    static func decode(_ data: Data) -> WidgetSnapshot? {
        struct Header: Decodable { let version: Int }
        guard let header = try? JSONDecoder().decode(Header.self, from: data), header.version == WidgetContract.version,
              let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: data), !snapshot.days.isEmpty,
              snapshot.days.allSatisfy({ !$0.yard.slots.isEmpty })
        else { return nil }
        return snapshot
    }

    /// 공유 폴더의 자료. 폴더가 없거나(App Group 미설정) 파일이 없으면 nil이다
    static func load(from folder: URL?) -> WidgetSnapshot? {
        guard let folder, let data = try? Data(contentsOf: folder.appendingPathComponent(WidgetContract.fileName)) else { return nil }
        return decode(data)
    }

    /// 단골 위젯의 예시 자료(`packages/contracts/samples`). 앱이 쓰는 자료와 같은 모양의 하루치이고, 없는 언어면 영어다
    static func sample(locale: String) -> WidgetSnapshot? {
        let url = Bundle.widget.url(forResource: "widget-sample.\(locale)", withExtension: "json")
            ?? Bundle.widget.url(forResource: "widget-sample.en", withExtension: "json")
        return url.flatMap { try? Data(contentsOf: $0) }.flatMap(decode)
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
    let yard: Yard

    struct Fumi: Decodable, Equatable {
        enum State: String, Decodable { case waiting, sent, rested }
        let state: State
        let stamp: WidgetStamp
        let met: String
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

    /// 마당 중간과 큰. slots는 from 순서이고 첫 칸은 0시다
    struct Yard: Decodable, Equatable {
        let met: String
        let metLong: String
        let postmark: String
        let head: WidgetHeadWear?
        let neck: WidgetNeckWear?
        let theme: WidgetYardTheme?
        let slots: [Slot]

        /// 그 시(0~23)에 그리는 무대. 그 시보다 늦게 시작하는 칸은 고르지 않는다
        func slot(hour: Int) -> Slot {
            slots.last(where: { $0.from <= hour }) ?? slots[0]
        }

        struct Slot: Decodable, Equatable {
            let from: Int
            let sky: WidgetSky
            let face: WidgetFace
            let friends: [WidgetFriend]
            let tone: WidgetTone
            /// 캡션 제목. 줄바꿈이 있으면 중간 위젯은 두 줄로, 큰 위젯은 한 줄로 싣는다
            let title: String
        }
    }

    struct Cell: Decodable, Equatable {
        let date: String
        let day: Int
        let weekday: String
        let stamp: WidgetStamp
        let today: Bool
    }
}

enum LocalDay {
    /// `YYYY-MM-DD`의 그 시. 읽을 수 없으면 nil
    static func date(_ text: String, hour: Int, calendar: Calendar) -> Date? {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: hour))
    }

    /// 기기 시간대의 그레고리력. 기기 달력을 일본 연호나 불기로 두어도 날짜와 자정은 앱과 같은 그레고리력으로 센다
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        return calendar
    }

    /// 기기 로컬 날짜. 웹의 `localDate`와 같은 `YYYY-MM-DD`. 넘긴 달력의 시간대만 쓰고 연월일은 늘 그레고리력이다
    static func string(_ date: Date, calendar: Calendar) -> String {
        var gregorian = Calendar(identifier: .gregorian)
        gregorian.timeZone = calendar.timeZone
        let c = gregorian.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}
