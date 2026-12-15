import SwiftUI
import WidgetKit

/// 감정 달력 위젯. 중간은 오늘로 끝나는 7일, 큰 것은 이번 달을 일요일 시작 격자로 보인다.
/// 기록한 날은 기분 우표, 지난 빈 날과 쉰 날은 달 우표, 기록 전 오늘과 오지 않은 날은 빈 우표 틀이고 오늘은 굵은 날짜와 밑줄이다
struct CalendarWidgetView: View {
    let entry: SnapshotEntry
    let family: WidgetFamily

    var body: some View {
        if let snapshot = entry.snapshot, entry.day != nil, entry.locked {
            LockedWidgetView(name: snapshot.lock.calendar, lock: snapshot.lock,
                             size: family == .systemLarge ? WidgetSize.large : WidgetSize.medium) {
                if let sample = entry.underCover { CalendarWidgetView(entry: sample, family: family) }
            }
        } else if let day = entry.day {
            if family == .systemLarge {
                month(day.month)
            } else {
                week(day.week)
            }
        } else {
            EmptyWidgetView(size: family == .systemLarge ? WidgetSize.large : WidgetSize.medium)
        }
    }

    static let column: CGFloat = 332 / 7

    private func header(_ title: String, _ subtitle: String, subtitleY: CGFloat, titleY: CGFloat) -> some View {
        Group {
            Text(title)
                .font(.system(size: 15, weight: .bold))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(1)
                .frame(width: 260, alignment: .leading)
                .offset(x: 16, y: titleY)
            Text(subtitle)
                .font(.system(size: 12))
                .foregroundColor(FuminekoColor.inkWarm)
                .lineLimit(1)
                .frame(width: 260, alignment: .leading)
                .offset(x: 16, y: subtitleY)
        }
    }

    private func dayNumber(_ cell: WidgetDay.Cell, size: CGFloat) -> some View {
        Text("\(cell.day)")
            .font(.system(size: size, weight: cell.today ? .bold : .medium))
            .foregroundColor(cell.stamp == .frame && !cell.today ? FuminekoColor.ink3 : FuminekoColor.ink)
    }

    /// 오늘 화면 날짜 띠와 같은 배치. 오른쪽 위에 후미 얼굴만 둔다
    private func week(_ week: WidgetDay.Week) -> some View {
        WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            header(week.title, week.subtitle, subtitleY: 36, titleY: 13)
            Art("face-base").at(292, 16, 56, 40.9)
            ForEach(Array(week.days.enumerated()), id: \.offset) { index, cell in
                let x = 16 + CGFloat(index) * Self.column
                Text(cell.weekday)
                    .font(.system(size: 11, weight: cell.today ? .bold : .regular))
                    .foregroundColor(FuminekoColor.inkWarm)
                    .at(x, 68, Self.column, 13)
                dayNumber(cell, size: 17).at(x, 84, Self.column, 21)
                if cell.today {
                    TodayBar().at(x + (Self.column - 20.6) / 2, 107.1, 20.6, 2.8)
                }
                StampView(stamp: cell.stamp).at(x + (Self.column - 30) / 2, 116, 30, 36)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(week.title), \(week.subtitle)"))
    }

    /// 이번 달 격자의 줄 수(앞 빈칸 포함)
    static func rows(_ month: WidgetDay.Month) -> Int {
        (month.leadingBlanks + month.days.count + 6) / 7
    }

    /// 오늘이 있는 요일 열(일요일 0). 오늘이 이번 달에 없으면 일요일 열이다
    /// 큰 달력의 빼꼼. 오늘 요일 열 가운데에 서고 담장 선은 시안처럼 104 근처를 지난다
    static func peek(_ todayColumn: Int) -> Peek {
        Peek(centerX: 16 + CGFloat(todayColumn) * column + column / 2, y: 68, width: 58.5)
    }

    static func todayColumn(_ month: WidgetDay.Month) -> Int {
        month.days.firstIndex(where: \.today).map { (month.leadingBlanks + $0) % 7 } ?? 0
    }

    /// 이번 달 격자. 요일 줄 위 담장 선 너머로 후미가 오늘 요일 열에서 내다본다
    private func month(_ month: WidgetDay.Month) -> some View {
        let rows = Self.rows(month)
        // 시안은 다섯 줄 간격 49.28이다. 여섯 줄인 달은 아래에 닿지 않게 줄 간격과 우표를 줄인다
        let rowHeight = min(49.28, (382 - 126.88 - 4) / CGFloat(rows))
        let stampHeight = min(30, rowHeight - 18.5)
        let stampWidth = stampHeight * 25 / 30
        let todayColumn = Self.todayColumn(month)
        let peek = Self.peek(todayColumn)

        return WidgetCanvas(width: WidgetSize.large.width, height: WidgetSize.large.height) {
            header(month.title, month.subtitle, subtitleY: 29, titleY: 9)
            WallLine(lineWidth: 1.56).at(16, peek.wallY - 2, 332, 4)
            Art("peek").at(peek.x, peek.y, peek.width, peek.height)
            ForEach(Array(month.weekdays.enumerated()), id: \.offset) { index, weekday in
                Text(weekday)
                    .font(.system(size: 10, weight: index == todayColumn ? .bold : .regular))
                    .foregroundColor(FuminekoColor.inkWarm)
                    .at(16 + CGFloat(index) * Self.column, 112, Self.column, 12)
            }
            ForEach(Array(month.days.enumerated()), id: \.offset) { index, cell in
                let slot = month.leadingBlanks + index
                let x = 16 + CGFloat(slot % 7) * Self.column
                let y = 126.88 + CGFloat(slot / 7) * rowHeight
                dayNumber(cell, size: 10).at(x, y, Self.column, 12)
                if cell.today {
                    TodayBar().at(x + (Self.column - 16) / 2, y + 12.3, 16, 2.8)
                }
                StampView(stamp: cell.stamp).at(x + (Self.column - stampWidth) / 2, y + 16.72, stampWidth, stampHeight)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(month.title), \(month.subtitle)"))
    }
}
