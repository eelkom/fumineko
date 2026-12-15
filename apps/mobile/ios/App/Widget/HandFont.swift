import CoreText
import SwiftUI

/// 후미의 말(말풍선, 편지 본문, 서명)에 쓰는 손글씨. 앱과 같이 한국어와 영어는 개구 굵게, 일본어는 하치마루 팝이다(둘 다 SIL OFL 1.1).
/// 글꼴에 없는 글자는 시스템 글꼴로 보인다
enum HandFont {
    static let files = ["Gaegu-Bold", "HachiMaruPop-Regular"]

    /// 위젯 프로세스에 글꼴을 한 번만 올린다. 올리지 못한 글꼴은 시스템 글꼴로 보인다
    private static let registered: Void = {
        for file in files {
            guard let url = Bundle.widget.url(forResource: file, withExtension: "ttf") else { continue }
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }()

    /// 일본어 손글씨는 글자가 넓고 줄이 높아 크기를 따로 준다
    struct Size {
        let base: CGFloat
        let japanese: CGFloat

        func points(_ locale: String?) -> CGFloat { isJapanese(locale) ? japanese : base }
    }

    static func name(_ locale: String?) -> String { isJapanese(locale) ? files[1] : files[0] }

    static func isJapanese(_ locale: String?) -> Bool { locale == "ja" }

    static func font(_ locale: String?, _ size: Size) -> Font {
        _ = registered
        return .custom(name(locale), fixedSize: size.points(locale))
    }
}

extension View {
    /// 하치마루 팝은 굵기가 하나라 앱처럼 굵게 보이도록 살짝 옆에 한 번 더 그린다
    func handBold(_ locale: String?) -> some View {
        overlay(alignment: .topLeading) {
            if HandFont.isJapanese(locale) { self.offset(x: 0.5).accessibilityHidden(true) }
        }
    }
}
