import SwiftUI
import WidgetKit

/// 위젯 공통 바탕과 그리는 틀. 시안(iPhone 기준 작은 170, 중간 364×170, 큰 364×382pt)의 좌표로 그리고
/// 실제 위젯 크기에 맞춰 같은 비율로 줄이거나 늘린다. 바탕은 종이색(시안의 크림 바탕)이고 골목 배경은 없다
struct WidgetCanvas<Content: View>: View {
    let width: CGFloat
    let height: CGFloat
    @ViewBuilder let content: () -> Content

    var body: some View {
        GeometryReader { proxy in
            let scale = min(proxy.size.width / width, proxy.size.height / height)
            ZStack(alignment: .topLeading) { content() }
                .frame(width: width, height: height, alignment: .topLeading)
                .clipped()
                .scaleEffect(scale, anchor: .center)
                .frame(width: proxy.size.width, height: proxy.size.height)
        }
        .paperBackground()
    }
}

/// 위젯이 직접 가진 문구(`packages/i18n`의 widget 절에서 만든 Localizable.strings). 자료가 없을 때와 위젯 고르기 화면에만 쓰고 기기 언어를 따른다
enum WidgetText {
    static func string(_ key: String) -> LocalizedStringKey { LocalizedStringKey(key) }
}

enum WidgetSize {
    static let small = CGSize(width: 170, height: 170)
    static let medium = CGSize(width: 364, height: 170)
    static let large = CGSize(width: 364, height: 382)
}

extension View {
    /// 시안 좌표(왼쪽 위 기준)에 놓는다
    func at(_ x: CGFloat, _ y: CGFloat, _ width: CGFloat, _ height: CGFloat) -> some View {
        frame(width: width, height: height).offset(x: x, y: y)
    }

    func paperBackground() -> some View {
        modifier(PaperBackground())
    }
}

private struct PaperBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 17.0, *) {
            content.containerBackground(for: .widget) { FuminekoColor.bg }
        } else {
            content.background(FuminekoColor.bg)
        }
    }
}

/// 위젯에 넣은 그림. 색을 지우는 홈 화면 모드(색조)에서도 우표와 후미의 색을 그대로 둔다
struct Art: View {
    let name: String

    init(_ name: String) { self.name = name }

    var body: some View {
        if #available(iOS 18.0, *) {
            Image(name, bundle: .widget).resizable().widgetAccentedRenderingMode(.fullColor)
        } else {
            Image(name, bundle: .widget).resizable()
        }
    }
}

/// 우표 한 장. 기분 우표, 달 우표, 빈 우표 틀이고 날짜만 두는 칸(blank)은 비운다.
/// 기분 우표와 달 우표 그림은 톱니가 좌우로 칸보다 조금(폭의 1/15씩) 나와 있어 칸 가운데에 넓게 둔다
struct StampView: View {
    let stamp: WidgetStamp

    var body: some View {
        GeometryReader { proxy in
            switch stamp {
            case .blank:
                Color.clear
            case .frame:
                Art("stamp-frame")
            default:
                let width = proxy.size.width * 68 / 60
                Art("stamp-\(stamp.rawValue)")
                    .frame(width: width, height: proxy.size.height)
                    .offset(x: (proxy.size.width - width) / 2)
            }
        }
    }
}

/// 후미 윤곽선과 같은 갈색의 담장 선. 후미가 이 선 너머로 내다본다
struct WallLine: View {
    var body: some View { Rectangle().fill(FuminekoColor.brown) }
}

/// 담장 너머로 머리와 앞발, 봉투를 내민 후미(기본 얼굴)의 자리. 담장 선이 머리와 앞발 사이를 지나도록
/// 뒤(peek-back)와 얼굴, 담장 선, 앞(peek-front) 순서로 겹친다. 비율은 시안의 빼꼼 틀(124.2×97.2)과 얼굴 자리다
struct Peek {
    let x: CGFloat
    let y: CGFloat
    let width: CGFloat
    var height: CGFloat { width * 0.7826 }
    var faceX: CGFloat { x + width * 0.1694 }
    var faceY: CGFloat { y - width * 0.0707 }
    var faceSize: CGFloat { width * 0.7158 }
}

/// 앱을 한 번도 열지 않아 자료가 없을 때. 후미와 앱을 열어 후미를 만나 보라는 한 줄만 둔다
struct EmptyWidgetView: View {
    let size: CGSize

    var body: some View {
        WidgetCanvas(width: size.width, height: size.height) {
            Text(WidgetText.string("empty"), bundle: .widget)
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(FuminekoColor.ink)
                .multilineTextAlignment(.leading)
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)
                .frame(width: size.width - 28, alignment: .leading)
                .offset(x: 14, y: 14)
            SmallFumi(state: .waiting).offset(y: size.height - 131)
        }
    }
}

/// 작은 후미 위젯처럼 왼쪽 경계에서 나오는 후미. 그림은 시안 위젯 틀(170)에 잘린 모양 그대로 (0, 0)에서 시작하고 높이는 131이다.
/// 쉰 날은 잠든 그림을 함께 쓴다
struct SmallFumi: View {
    let state: WidgetDay.Fumi.State

    var body: some View {
        if state == .sent {
            Art("fumi-small-sent").frame(width: 110, height: 131)
        } else {
            Art("fumi-small-waiting").frame(width: 121.67, height: 131)
        }
    }
}

private final class WidgetBundleToken {}

extension Bundle {
    /// 위젯 그림과 문구가 든 묶음. 위젯 확장에서는 확장 자신이고, 그림을 확인하는 테스트에서는 테스트 묶음이다
    static let widget = Bundle(for: WidgetBundleToken.self)
}
