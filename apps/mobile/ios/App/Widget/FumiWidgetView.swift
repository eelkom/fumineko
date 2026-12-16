import SwiftUI
import WidgetKit

/// 후미 위젯(무료 기록 위젯). 후미와 만난 지 N일과 오늘 봉투를 보냈는지 두 줄, 후미. 작은 것은 오른쪽 위에 오늘 우표, 중간은 허리 우표와 말풍선을 단다
struct FumiWidgetView: View {
    let entry: SnapshotEntry
    let family: WidgetFamily

    var body: some View {
        if let day = entry.day {
            if family == .systemSmall {
                small(day.fumi)
            } else {
                medium(day.fumi)
            }
        } else {
            EmptyWidgetView(size: family == .systemSmall ? WidgetSize.small : WidgetSize.medium)
        }
    }

    static let metX: CGFloat = 14
    static let metSize: CGFloat = 17
    static let metMinScale: CGFloat = 0.7
    static let smallStampX: CGFloat = 128

    /// 만난 날 줄의 폭. 작은 것은 오늘 우표, 중간은 말풍선 앞에서 끝나고 넘치면 글자를 줄인다
    static func metWidth(_ family: WidgetFamily) -> CGFloat {
        family == .systemSmall ? 112 : 125
    }

    private func lines(_ fumi: WidgetDay.Fumi, statusY: CGFloat, statusColor: Color) -> some View {
        Group {
            Text(fumi.met)
                .font(.system(size: Self.metSize, weight: .bold))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(1)
                .minimumScaleFactor(Self.metMinScale)
                .frame(width: Self.metWidth(family), alignment: .leading)
                .offset(x: Self.metX, y: 11)
            Text(fumi.status)
                .font(.system(size: 11))
                .foregroundColor(statusColor)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(width: 110, alignment: .leading)
                .offset(x: Self.metX, y: statusY)
        }
    }

    /// 앱 아이콘처럼 왼쪽 경계에서 나오는 후미. 보내기 전과 쉰 날은 잠든 얼굴, 보낸 뒤 반가운 얼굴
    private func small(_ fumi: WidgetDay.Fumi) -> some View {
        WidgetCanvas(width: WidgetSize.small.width, height: WidgetSize.small.height) {
            SmallFumi(state: fumi.state)
            lines(fumi, statusY: 32, statusColor: FuminekoColor.inkWarm)
            StampView(stamp: fumi.stamp).at(Self.smallStampX, 16, 26, 31.2)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(fumi.met), \(fumi.status)"))
    }

    /// 허리 우표가 위젯 왼쪽 끝까지 이어지는 후미와 오늘 화면과 같은 말풍선. 얼굴은 보내기 전 기본, 보낸 뒤 반가움, 쉰 날 쉼
    private func medium(_ fumi: WidgetDay.Fumi) -> some View {
        WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            FumiBody(band: fumi.band, state: fumi.state).at(0, 40, WidgetSize.medium.width, 130)
            lines(fumi, statusY: 35, statusColor: FuminekoColor.ink)
            Bubble(text: fumi.bubble, locale: entry.snapshot?.locale).offset(x: Bubble.x, y: 8.3)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(fumi.met), \(fumi.status), \(fumi.bubble)"))
    }

    /// 중간 후미 몸 그림. 얼굴만 상태마다 다르고(보내기 전 기본, 보낸 뒤 반가움, 쉰 날 쉼) 몸과 빈 우표 칸은 같다
    static func body(_ state: WidgetDay.Fumi.State) -> String {
        switch state {
        case .waiting: return "fumi-medium-waiting"
        case .sent: return "fumi-medium-sent"
        case .rested: return "fumi-medium-rested"
        }
    }
}

/// 중간 후미의 긴 몸(시안 364×130 틀, 위젯 아래 끝까지). 우표 칸을 비운 몸 그림 위 마디 자리 다섯 칸에
/// 앱이 넘긴 마디 무늬를 머리 쪽부터 붙인다. 마디가 다섯보다 적으면 왼쪽 칸은 빈 허리로 남는다
struct FumiBody: View {
    let band: [String]
    let state: WidgetDay.Fumi.State

    var body: some View {
        ZStack(alignment: .topLeading) {
            Art(FumiWidgetView.body(state))
            ForEach(Self.placed(band), id: \.slot) { slot, pattern in
                // 모르는 무늬(앱이 더 새 판)는 집중 우표로 그린다
                BandStamp(pattern: WidgetPattern(rawValue: pattern) ?? .focus)
                    .at(Self.firstX + CGFloat(slot) * Self.pitch, Self.y, Self.stamp.width, Self.stamp.height)
            }
        }
    }

    /// 마디 무늬를 놓을 칸. 가장 최근 마디가 머리 쪽 끝 칸(4)이고, 마디가 적으면 왼쪽 칸이 빈다
    static func placed(_ band: [String]) -> [(slot: Int, pattern: String)] {
        let shown = Array(band.suffix(slots))
        let first = slots - shown.count
        return shown.enumerated().map { (first + $0.offset, $0.element) }
    }

    // 몸 그림의 마디 우표 자리. 그림 좌표(마디 폭 40, 우표 35×21.6을 0.68배)를 위젯 틀 배율 364/303.3로 옮긴 값이다
    static let slots = 5
    static let firstX: CGFloat = 1.32
    static let pitch: CGFloat = 48.005
    static let y: CGFloat = 82.39
    static let stamp = CGSize(width: 28.56, height: 17.63)
}

/// 오늘 화면과 같은 말풍선(크림 바탕, 갈색 테두리, 점 둘). 시안 왼쪽 끝 145.6에서 시작해 위젯 안전 여백 16 안에서 늘어난다
struct Bubble: View {
    let text: String
    let locale: String?

    var body: some View {
        // 짧으면 글에 맞춰 줄고, 넘치면 최대 폭 안에서 글자를 줄인다
        ViewThatFits(in: .horizontal) {
            label.fixedSize()
            label.frame(width: Self.maxWidth, alignment: .leading)
        }
        .frame(width: Self.maxWidth, alignment: .leading)
    }

    static let x: CGFloat = 145.6
    static let maxWidth: CGFloat = 202.4
    static let height: CGFloat = 40.4
    static let textSize = HandFont.Size(base: 17, japanese: 14)
    static let minScale: CGFloat = 0.7

    /// 앱처럼 일본어는 글자가 넓어 옆 여백을 줄인다
    static func padding(_ locale: String?) -> CGFloat { HandFont.isJapanese(locale) ? 10 : 14 }

    /// 말풍선 왼쪽에서 큰 점 가운데까지. 두 귀 사이 위인 125를 넘지 않고, 말풍선이 거기까지 닿지 않으면 오른쪽 끝에서 22 안쪽이다
    static func dotX(width: CGFloat) -> CGFloat {
        min(125, width - 22)
    }

    /// 처음 만난 날의 인사처럼 두 줄인 말은 위젯 한 줄 말풍선에 첫 줄만 싣는다
    private var label: some View {
        Text(text.split(separator: "\n").first.map(String.init) ?? text)
            .font(HandFont.font(locale, Self.textSize))
            .foregroundColor(FuminekoColor.ink)
            .lineLimit(1)
            .minimumScaleFactor(Self.minScale)
            .handBold(locale)
            .padding(.horizontal, Self.padding(locale))
            .frame(height: Self.height)
            .background(
                RoundedRectangle(cornerRadius: 17.47).fill(FuminekoColor.cream)
                    .overlay(RoundedRectangle(cornerRadius: 17.47).stroke(FuminekoColor.brown, lineWidth: 1.94))
            )
            .overlay(
                GeometryReader { box in
                    BubbleDots().offset(x: Self.dotX(width: box.size.width), y: Self.height)
                }
            )
    }
}

/// 말풍선과 후미를 잇는 점 둘(앱 말풍선과 같은 크기). 큰 점은 말풍선 아래, 작은 점은 그 오른쪽 아래 후미 쪽이다. 원점은 말풍선 아래 끝의 큰 점 가운데다
struct BubbleDots: View {
    struct Dot {
        let center: CGPoint
        let radius: CGFloat
        let line: CGFloat

        var top: CGFloat { center.y - radius - line / 2 }
        var bottom: CGFloat { center.y + radius + line / 2 }
        var right: CGFloat { center.x + radius + line / 2 }
    }

    static let big = Dot(center: CGPoint(x: 0, y: 10), radius: 4.2, line: 2)
    static let small = Dot(center: CGPoint(x: 8, y: 19), radius: 2.8, line: 1.6)

    var body: some View {
        ZStack {
            circle(Self.big)
            circle(Self.small)
        }
        .frame(width: 0, height: 0, alignment: .topLeading)
    }

    private func circle(_ dot: Dot) -> some View {
        Circle().fill(FuminekoColor.cream)
            .overlay(Circle().stroke(FuminekoColor.brown, lineWidth: dot.line))
            .frame(width: dot.radius * 2, height: dot.radius * 2)
            .position(dot.center)
    }
}
