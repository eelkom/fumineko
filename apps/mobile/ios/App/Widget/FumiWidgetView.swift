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

    private func lines(_ fumi: WidgetDay.Fumi, statusY: CGFloat, statusColor: Color) -> some View {
        Group {
            Text(fumi.met)
                .font(.system(size: 17, weight: .bold))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(width: 150, alignment: .leading)
                .offset(x: 14, y: 11)
            Text(fumi.status)
                .font(.system(size: 11))
                .foregroundColor(statusColor)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(width: 110, alignment: .leading)
                .offset(x: 14, y: statusY)
        }
    }

    /// 앱 아이콘처럼 왼쪽 경계에서 나오는 후미. 보내기 전과 쉰 날은 잠든 얼굴, 보낸 뒤 반가운 얼굴
    private func small(_ fumi: WidgetDay.Fumi) -> some View {
        WidgetCanvas(width: WidgetSize.small.width, height: WidgetSize.small.height) {
            SmallFumi(state: fumi.state)
            lines(fumi, statusY: 32, statusColor: FuminekoColor.inkWarm)
            StampView(stamp: fumi.stamp).at(128, 16, 26, 31.2)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(fumi.met), \(fumi.status)"))
    }

    /// 허리 우표가 위젯 왼쪽 끝까지 이어지는 후미와 오늘 화면과 같은 말풍선. 얼굴은 보내기 전 기본, 보낸 뒤 반가움, 쉰 날 쉼
    private func medium(_ fumi: WidgetDay.Fumi) -> some View {
        WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            FumiBody(band: fumi.band, state: fumi.state).at(0, 40, WidgetSize.medium.width, 130)
            lines(fumi, statusY: 35, statusColor: FuminekoColor.ink)
            Bubble(text: fumi.bubble).offset(x: 145.6, y: 8.3)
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

/// 오늘 화면의 말풍선과 같은 색(크림 바탕, 갈색 테두리)에 꼬리가 있는 위젯 말풍선. 시안 왼쪽 끝 145.6에서 시작해 위젯 안전 여백 16 안에서 늘어나고,
/// 꼬리는 후미 얼굴 위(시안 234.9)를 가리킨다
struct Bubble: View {
    let text: String

    var body: some View {
        ZStack(alignment: .topLeading) {
            // 짧으면 글에 맞춰 줄고, 넘치면 최대 폭 안에서 글자를 줄인다
            ViewThatFits(in: .horizontal) {
                label.fixedSize()
                label.frame(width: Self.maxWidth, alignment: .leading)
            }
            .frame(width: Self.maxWidth, alignment: .leading)
            BubbleTail()
                .at(89.3, 38.4, 15.53, 13.59)
        }
    }

    static let maxWidth: CGFloat = 202.4

    /// 처음 만난 날의 인사처럼 두 줄인 말은 위젯 한 줄 말풍선에 첫 줄만 싣는다
    private var label: some View {
        Text(text.split(separator: "\n").first.map(String.init) ?? text)
            .font(.system(size: 14, weight: .semibold, design: .rounded))
            .foregroundColor(FuminekoColor.ink)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(.horizontal, 14)
            .frame(height: 40.4)
            .background(
                RoundedRectangle(cornerRadius: 17.47).fill(FuminekoColor.cream)
                    .overlay(RoundedRectangle(cornerRadius: 17.47).stroke(FuminekoColor.brown, lineWidth: 1.94))
            )
    }
}

private struct BubbleTail: View {
    var body: some View {
        Canvas { context, size in
            var fill = Path()
            fill.move(to: .zero)
            fill.addLine(to: CGPoint(x: size.width, y: 0))
            fill.addLine(to: CGPoint(x: size.width * 0.35, y: size.height))
            fill.closeSubpath()
            context.fill(fill, with: .color(FuminekoColor.cream))
            var edge = Path()
            edge.move(to: .zero)
            edge.addLine(to: CGPoint(x: size.width * 0.35, y: size.height))
            edge.addLine(to: CGPoint(x: size.width, y: 0))
            context.stroke(edge, with: .color(FuminekoColor.brown), style: StrokeStyle(lineWidth: 1.94, lineJoin: .round))
        }
    }
}
