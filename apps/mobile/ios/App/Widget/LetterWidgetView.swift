import SwiftUI
import WidgetKit

/// 후미의 편지 위젯. 그날 후미가 두고 간 하루 소식을 펼친 편지로 보이고, 아래 담장 선 너머로 후미가 상체를 내민다.
/// 위젯에 보였다고 앱 우편함의 읽음 상태는 바뀌지 않는다(위젯은 자료를 읽기만 한다)
struct LetterWidgetView: View {
    let entry: SnapshotEntry

    var body: some View {
        if let snapshot = entry.snapshot, entry.day != nil, entry.locked {
            LockedWidgetView(name: snapshot.lock.letter, lock: snapshot.lock, size: WidgetSize.medium) {
                if let sample = entry.underCover { LetterWidgetView(entry: sample) }
            }
        } else if let letter = entry.day?.letter {
            content(letter)
        } else {
            EmptyWidgetView(size: WidgetSize.medium)
        }
    }

    private func content(_ letter: WidgetDay.Letter) -> some View {
        let peek = Peek(centerX: 306.5, y: 87.6, width: 101.4)
        return WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            Text(letter.date)
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(FuminekoColor.inkWarm)
                .frame(width: 200, alignment: .leading)
                .offset(x: 18, y: 16)
            // 본문이 넘치면 세 줄에서 말줄임한다
            Text(letter.body)
                .font(.system(size: 16, weight: .semibold, design: .rounded))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(3)
                .lineSpacing(4)
                .truncationMode(.tail)
                .frame(width: 216, height: 76, alignment: .topLeading)
                .offset(x: 18, y: 40)
            Text(letter.sign)
                .font(.system(size: 15, weight: .semibold, design: .rounded))
                .foregroundColor(FuminekoColor.brown)
                .lineLimit(1)
                .frame(width: 200, alignment: .leading)
                .offset(x: 18, y: 121)
            WallLine(lineWidth: 2.7).at(18, peek.wallY - 2, 328, 4)
            Art("peek").at(peek.x, peek.y, peek.width, peek.height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(letter.body) \(letter.sign)"))
    }
}
