import Foundation

/// 위젯이 그릴 때와 그때 보일 날. 앱을 열지 않아도 기기 로컬 자정마다 새 날로 바뀐다
enum WidgetTimeline {
    struct Item: Equatable {
        let date: Date
        /// 자료가 없으면 nil(앱을 열어 후미를 만나라는 빈 상태)
        let day: WidgetDay?
    }

    /// 한 시간마다 그리는 위젯(마당)이 미리 두는 시간. 그 뒤에는 위젯이 자료를 다시 읽어 이어 간다
    static let hourlySpan = 48

    /// 지금 한 번, 그 뒤 로컬 자정마다 한 번. 자료의 마지막 날을 지난 첫 자정까지 두어, 그 뒤로는 마지막 날 모습에 머문다.
    /// hourly면 자정 대신 앞으로 48시간 동안 정시마다 둔다(무대와 시각 글이 시마다 바뀐다).
    /// 단골이 끝나는 시각이 그 사이에 있으면 그 시각에도 하나 두어 앱을 열지 않아도 잠긴다.
    /// 자료가 없으면 지금 하나만 둔다(앱이 자료를 쓰면 다시 그리게 한다)
    static func items(now: Date, snapshot: WidgetSnapshot?, calendar: Calendar, hourly: Bool = false) -> [Item] {
        guard let snapshot else { return [Item(date: now, day: nil)] }
        var dates = hourly ? hours(after: now, calendar: calendar) : midnights(after: now, snapshot: snapshot, calendar: calendar)
        if let until = snapshot.untilDate, until > now, let last = dates.last, until < last {
            dates.append(until)
            dates.sort()
        }
        return dates.map { Item(date: $0, day: snapshot.day(on: LocalDay.string($0, calendar: calendar))) }
    }

    /// 지금과 앞으로 48시간 동안의 정시
    private static func hours(after now: Date, calendar: Calendar) -> [Date] {
        var dates = [now]
        guard var hour = calendar.dateInterval(of: .hour, for: now)?.end else { return dates }
        for _ in 0 ..< hourlySpan {
            dates.append(hour)
            guard let next = calendar.date(byAdding: .hour, value: 1, to: hour) else { break }
            hour = next
        }
        return dates
    }

    private static func midnights(after now: Date, snapshot: WidgetSnapshot, calendar: Calendar) -> [Date] {
        var dates = [now]
        var midnight = calendar.startOfDay(for: now)
        // 자료는 14일 안팎이라 넉넉히 끊는다. 시계가 크게 틀어져도 끝없이 돌지 않는다
        for _ in 0 ..< 32 {
            guard let next = nextMidnight(after: midnight, calendar: calendar) else { break }
            midnight = next
            dates.append(midnight)
            if LocalDay.string(midnight, calendar: calendar) > snapshot.lastDate { break }
        }
        return dates
    }

    /// 다음 날의 시작. 일광 절약 시간으로 자정이 없는 날도 그날의 첫 시각이 된다
    static func nextMidnight(after date: Date, calendar: Calendar) -> Date? {
        let start = calendar.startOfDay(for: date)
        guard let noon = calendar.date(byAdding: DateComponents(day: 1, hour: 12), to: start) else { return nil }
        return calendar.startOfDay(for: noon)
    }
}
