import Foundation

/// 위젯이 그릴 때와 그때 보일 날. 앱을 열지 않아도 기기 로컬 자정마다 새 날로 바뀐다
enum WidgetTimeline {
    struct Item: Equatable {
        let date: Date
        /// 자료가 없으면 nil(앱을 열어 후미를 만나라는 빈 상태)
        let day: WidgetDay?
    }

    /// 지금 한 번, 그 뒤 로컬 자정마다 한 번. 자료의 마지막 날을 지난 첫 자정까지 두어, 그 뒤로는 마지막 날 모습에 머문다.
    /// 자료가 없으면 지금 하나만 둔다(앱이 자료를 쓰면 다시 그리게 한다)
    static func items(now: Date, snapshot: WidgetSnapshot?, calendar: Calendar) -> [Item] {
        guard let snapshot else { return [Item(date: now, day: nil)] }
        var dates = [now]
        var midnight = calendar.startOfDay(for: now)
        // 자료는 14일 안팎이라 넉넉히 끊는다. 시계가 크게 틀어져도 끝없이 돌지 않는다
        for _ in 0 ..< 32 {
            guard let next = nextMidnight(after: midnight, calendar: calendar) else { break }
            midnight = next
            dates.append(midnight)
            if LocalDay.string(midnight, calendar: calendar) > snapshot.lastDate { break }
        }
        return dates.map { Item(date: $0, day: snapshot.day(on: LocalDay.string($0, calendar: calendar))) }
    }

    /// 다음 날의 시작. 일광 절약 시간으로 자정이 없는 날도 그날의 첫 시각이 된다
    static func nextMidnight(after date: Date, calendar: Calendar) -> Date? {
        let start = calendar.startOfDay(for: date)
        guard let noon = calendar.date(byAdding: DateComponents(day: 1, hour: 12), to: start) else { return nil }
        return calendar.startOfDay(for: noon)
    }
}
