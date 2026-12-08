import SwiftUI
import WidgetKit

/// 후미 위젯. 허리 길이와 오늘 봉투를 보냈는지 두 줄, 후미. 작은 것은 오른쪽 위에 오늘 우표, 중간은 허리 우표와 말풍선을 단다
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
            Text(fumi.length)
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
            SmallFumi(state: fumi.state).offset(y: 39)
            lines(fumi, statusY: 32, statusColor: FuminekoColor.inkWarm)
            StampView(stamp: fumi.stamp).at(128, 16, 26, 31.2)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(fumi.length), \(fumi.status)"))
    }

    /// 허리 우표가 위젯 왼쪽 끝까지 이어지는 후미와 오늘 화면과 같은 말풍선. 얼굴은 보내기 전 기본, 보낸 뒤 반가움, 쉰 날 쉼
    private func medium(_ fumi: WidgetDay.Fumi) -> some View {
        WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            FumiBody(band: fumi.band).at(-100.27, 52.86, 419.33, 113.57)
            if let face = Self.face(fumi.state) {
                Art(face).at(240.18, 48.7, 80.82, 80.82)
            }
            lines(fumi, statusY: 35, statusColor: FuminekoColor.ink)
            Bubble(text: fumi.bubble).offset(x: 145.6, y: 8.3)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(fumi.length), \(fumi.status), \(fumi.bubble)"))
    }

    /// 몸 그림의 얼굴은 반가운 얼굴이라 보낸 뒤에는 그대로 두고, 나머지는 그 위에 얼굴을 덮는다
    static func face(_ state: WidgetDay.Fumi.State) -> String? {
        switch state {
        case .waiting: return "face-base"
        case .sent: return nil
        case .rested: return "face-rest"
        }
    }
}

/// 중간 후미의 긴 몸(시안 419.33×113.57 틀). 허리 우표를 뺀 몸 그림 위 마디 자리 여덟 칸에
/// 앱이 넘긴 마디 무늬를 머리 쪽부터 붙인다. 마디가 여덟보다 적으면 엉덩이 쪽 칸은 빈 허리로 남는다
struct FumiBody: View {
    let band: [String]

    var body: some View {
        let shown = Array(band.suffix(Self.slots))
        let first = Self.slots - shown.count
        ZStack(alignment: .topLeading) {
            Art("fumi-medium-body")
            ForEach(Array(shown.enumerated()), id: \.offset) { index, pattern in
                // 모르는 무늬(앱이 더 새 판)는 집중 우표로 그린다
                BandStamp(pattern: WidgetPattern(rawValue: pattern) ?? .focus)
                    .at(Self.firstX + CGFloat(first + index) * Self.pitch, Self.y, Self.stamp.width, Self.stamp.height)
            }
        }
    }

    // 시안 몸 그림의 마디 우표 자리
    static let slots = 8
    static let firstX: CGFloat = 54.6
    static let pitch: CGFloat = 34.944
    static let y: CGFloat = 58.706
    static let stamp = CGSize(width: 30.576, height: 18.87)
}

/// 오늘 화면과 같은 말풍선(크림 바탕, 갈색 테두리). 시안 왼쪽 끝 145.6에서 시작해 위젯 안전 여백 16 안에서 늘어나고,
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
