import SwiftUI
import WidgetKit

/// 홈 화면 위젯 세 가지. 자료는 앱이 App Group 폴더에 쓴 JSON 한 벌이고, 그림은 이 확장의 Assets에 있다.
/// 위젯 안에서 누르는 버튼은 없고, 누르면 앱 전용 주소로 앱의 알맞은 화면이 열린다
@main
struct FuminekoWidgetBundle: WidgetBundle {
    var body: some Widget {
        LetterWidget()
    }
}

/// 누르면 여는 앱 화면. 웹의 `platform/widgetLink`가 받는 주소와 같다
enum WidgetLink {
    static let today = URL(string: "fumineko://today")!
}

struct LetterWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LetterWidget", provider: SnapshotProvider()) { entry in
            LetterWidgetView(entry: entry).widgetURL(WidgetLink.today)
        }
        .configurationDisplayName(WidgetText.string("letterName"))
        .description(WidgetText.string("letterAbout"))
        .supportedFamilies([.systemMedium])
        .edgeToEdge()
    }
}

private extension WidgetConfiguration {
    /// 시안은 위젯 가장자리까지 그린다. iOS 17부터 생긴 기본 여백을 끈다
    func edgeToEdge() -> some WidgetConfiguration {
        if #available(iOS 17.0, *) {
            return contentMarginsDisabled()
        }
        return self
    }
}
