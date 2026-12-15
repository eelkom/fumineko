import SwiftUI
import WidgetKit

/// 후미의 편지 위젯. 그날 후미가 두고 간 하루 소식을 펼친 편지로 보이고, 아래 담장 선 너머로 후미가 상체를 내민다.
/// 위젯에 보였다고 앱 우편함의 읽음 상태는 바뀌지 않는다(위젯은 자료를 읽기만 한다)
struct LetterWidgetView: View {
    let entry: SnapshotEntry

    static let bodySize = HandFont.Size(base: 20, japanese: 15)
    static let signSize = HandFont.Size(base: 17, japanese: 13)
    /// 본문 칸과 줄 간격. 세 줄이 들어간다
    static let bodyBox = CGSize(width: 216, height: 76)
    static let bodyLineSpacing: CGFloat = 4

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
        let locale = entry.snapshot?.locale
        let peek = Peek(centerX: 306.5, y: 87.6, width: 101.4)
        return WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            Text(letter.date)
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(FuminekoColor.inkWarm)
                .frame(width: 200, alignment: .leading)
                .offset(x: 18, y: 16)
            // 본문이 넘치면 세 줄에서 말줄임한다
            Text(letter.body)
                .font(HandFont.font(locale, Self.bodySize))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(3)
                .lineSpacing(Self.bodyLineSpacing)
                .truncationMode(.tail)
                .handBold(locale)
                .frame(width: Self.bodyBox.width, height: Self.bodyBox.height, alignment: .topLeading)
                .offset(x: 18, y: 40)
            Text(letter.sign)
                .font(HandFont.font(locale, Self.signSize))
                .foregroundColor(FuminekoColor.brown)
                .lineLimit(1)
                .handBold(locale)
                .frame(width: 200, alignment: .leading)
                .offset(x: 18, y: 121)
            WallLine(lineWidth: 2.7).at(18, peek.wallY - 2, 328, 4)
            Art("peek").at(peek.x, peek.y, peek.width, peek.height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(letter.body) \(letter.sign)"))
    }
}
