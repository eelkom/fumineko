import SwiftUI

/// 중간 후미 허리에 붙는 마디 우표 한 칸. 웹 `entities/pet/art.tsx`의 `LinkStamp`과 같은 그림이다:
/// 기록 마디는 그날 기분 우표, 선물 마디는 선물 우표, 집중 마디는 집중 색에 지그재그, 예전 특별 무늬는 받은 그대로다.
/// 무늬는 웹과 같은 40×26 틀 좌표로 그리고 우표 폭의 112%로 늘려 가운데에 둔다
struct BandStamp: View {
    let pattern: String

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let markWidth = size.width * 1.12
            let markHeight = markWidth * 26 / 40
            ZStack {
                if !Self.epic.contains(pattern) {
                    Rectangle().fill(ground)
                    // 안쪽 사각 점선(M 우표 굵기 2를 폭 35 기준으로 줄인다)
                    let dash = size.width * 2 / 35
                    Rectangle()
                        .inset(by: dash / 2)
                        .stroke(FuminekoColor.stampMark, style: StrokeStyle(lineWidth: dash, dash: [dash, dash]))
                }
                BandMark(pattern: pattern)
                    .frame(width: markWidth, height: markHeight)
            }
            .frame(width: size.width, height: size.height)
        }
    }

    static let epic: Set<String> = ["galaxy", "rainbow", "gold"]

    private var ground: Color {
        switch pattern {
        case "wave": return FuminekoColor.mood1
        case "dots": return FuminekoColor.mood2
        case "stripe": return FuminekoColor.mood3
        case "knit": return FuminekoColor.mood4
        case "hearts": return FuminekoColor.mood5
        case "ribbon": return FuminekoColor.gift
        default: return FuminekoColor.focus
        }
    }
}

/// 40×26 틀에 그린 흰 무늬. 선 무늬는 굵기 2(리본 1.9, 집중 지그재그 2), 나머지는 면이다
private struct BandMark: View {
    let pattern: String

    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 40, y: size.height / 26)
            let white = GraphicsContext.Shading.color(.white)
            let line = StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)
            switch pattern {
            case "wave":
                var p = Path()
                for y in [10.5, 16.2] {
                    p.move(to: CGPoint(x: 10, y: y))
                    var x = 10.0
                    for i in 0 ..< 3 {
                        let up = i % 2 == 0
                        p.addCurve(to: CGPoint(x: x + 6.6, y: y), control1: CGPoint(x: x + 2.2, y: y + (up ? -1.87 : 1.87)), control2: CGPoint(x: x + 4.4, y: y + (up ? -1.87 : 1.87)))
                        x += 6.6
                    }
                }
                context.stroke(p, with: white, style: line)
            case "dots":
                for (x, y) in [(13.5, 9.8), (26.5, 9.8), (20.0, 17.0)] {
                    context.fill(Path(ellipseIn: CGRect(x: x - 2.5, y: y - 2.5, width: 5, height: 5)), with: white)
                }
            case "stripe":
                for y in [8.4, 14.6] {
                    context.fill(Path(roundedRect: CGRect(x: 10, y: y, width: 20, height: 3.2), cornerRadius: 1.6), with: white)
                }
            case "knit":
                var p = Path()
                for y in [9.2, 15.2] {
                    p.move(to: CGPoint(x: 10.5, y: y))
                    for i in 1 ... 6 {
                        p.addLine(to: CGPoint(x: 10.5 + Double(i) * 3.1, y: y + (i % 2 == 1 ? 3.1 : 0)))
                    }
                }
                context.stroke(p, with: white, style: line)
            case "hearts":
                for cx in [14.5, 25.5] {
                    var p = Path()
                    p.move(to: CGPoint(x: cx, y: 10.2))
                    p.addCurve(to: CGPoint(x: cx - 3.6, y: 12), control1: CGPoint(x: cx - 1.8, y: 7.5), control2: CGPoint(x: cx - 5.4, y: 9.3))
                    p.addLine(to: CGPoint(x: cx, y: 15.6))
                    p.addLine(to: CGPoint(x: cx + 3.6, y: 12))
                    p.addCurve(to: CGPoint(x: cx, y: 10.2), control1: CGPoint(x: cx + 5.4, y: 9.3), control2: CGPoint(x: cx + 1.8, y: 7.5))
                    p.closeSubpath()
                    context.fill(p, with: white)
                }
            case "ribbon":
                var p = Path()
                p.move(to: CGPoint(x: 20, y: 12.6))
                p.addCurve(to: CGPoint(x: 12.8, y: 11.6), control1: CGPoint(x: 17.6, y: 8.6), control2: CGPoint(x: 12.6, y: 8.2))
                p.addCurve(to: CGPoint(x: 20, y: 12.6), control1: CGPoint(x: 13, y: 14.6), control2: CGPoint(x: 17.4, y: 14.4))
                p.addCurve(to: CGPoint(x: 27.2, y: 11.6), control1: CGPoint(x: 22.4, y: 8.6), control2: CGPoint(x: 27.4, y: 8.2))
                p.addCurve(to: CGPoint(x: 20, y: 12.6), control1: CGPoint(x: 27, y: 14.6), control2: CGPoint(x: 22.6, y: 14.4))
                p.move(to: CGPoint(x: 19, y: 13.6))
                p.addLine(to: CGPoint(x: 16.4, y: 18.6))
                p.move(to: CGPoint(x: 21, y: 13.6))
                p.addLine(to: CGPoint(x: 23.6, y: 18.6))
                context.stroke(p, with: white, style: StrokeStyle(lineWidth: 1.9, lineCap: .round, lineJoin: .round))
                context.fill(Path(ellipseIn: CGRect(x: 18.4, y: 11, width: 3.2, height: 3.2)), with: white)
            case "galaxy":
                context.fill(Path(roundedRect: CGRect(x: 3, y: 3, width: 34, height: 20), cornerRadius: 6), with: .color(Color(red: 0.18, green: 0.227, blue: 0.431)))
                context.fill(star(cx: 14, cy: 11, r: 4), with: .color(Color(red: 1, green: 0.898, blue: 0.541)))
                for (x, y, r) in [(27.0, 17.0, 1.3), (31.0, 8.0, 1.0), (9.0, 19.0, 1.0)] {
                    context.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: white)
                }
            case "rainbow":
                for (i, color) in [FuminekoColor.mood5, FuminekoColor.mood4, FuminekoColor.mood3, FuminekoColor.mood2].enumerated() {
                    context.fill(Path(CGRect(x: 3, y: 4 + Double(i) * 4.6, width: 34, height: 4)), with: .color(color))
                }
            case "gold":
                context.fill(Path(roundedRect: CGRect(x: 3, y: 3, width: 34, height: 20), cornerRadius: 6), with: .color(Color(red: 0.961, green: 0.784, blue: 0.259)))
                context.fill(star(cx: 20, cy: 13, r: 6), with: .color(Color(red: 1, green: 0.953, blue: 0.769)))
            default:
                // 집중 마디의 지그재그
                var p = Path()
                p.move(to: CGPoint(x: 6, y: 15))
                for i in 1 ... 6 {
                    p.addLine(to: CGPoint(x: 6 + Double(i) * 4.67, y: i % 2 == 1 ? 11 : 15))
                }
                context.stroke(p, with: white, style: line)
            }
        }
    }

    private func star(cx: Double, cy: Double, r: Double) -> Path {
        var p = Path()
        for k in 0 ..< 10 {
            let a = -Double.pi / 2 + Double(k) * Double.pi / 5
            let rr = k % 2 == 1 ? r * 0.45 : r
            let point = CGPoint(x: cx + rr * cos(a), y: cy + rr * sin(a))
            if k == 0 { p.move(to: point) } else { p.addLine(to: point) }
        }
        p.closeSubpath()
        return p
    }
}
