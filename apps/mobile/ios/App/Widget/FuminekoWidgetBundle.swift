import SwiftUI
import WidgetKit

/// 홈 화면 위젯 세 가지. 자료는 앱이 App Group 폴더에 쓴 JSON 한 벌이고, 그림은 이 확장의 Assets에 있다.
/// 위젯 안에서 누르는 버튼은 없고, 누르면 앱 전용 주소로 앱의 알맞은 화면이 열린다
@main
struct FuminekoWidgetBundle: WidgetBundle {
    var body: some Widget {
        FumiWidget()
        CalendarWidget()
        LetterWidget()
    }
}

/// 누르면 여는 앱 화면. 웹의 `platform/widgetLink`가 받는 주소와 같다
enum WidgetLink {
    static let today = URL(string: "fumineko://today")!
    static let report = URL(string: "fumineko://report")!
}

struct FumiWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "FumiWidget", provider: SnapshotProvider()) { entry in
            FamilyReader { FumiWidgetView(entry: entry, family: $0) }.widgetURL(WidgetLink.today)
        }
        .configurationDisplayName(WidgetText.string("fumiName"))
        .description(WidgetText.string("fumiAbout"))
        .supportedFamilies([.systemSmall, .systemMedium])
        .edgeToEdge()
    }
}

struct CalendarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "CalendarWidget", provider: SnapshotProvider()) { entry in
            FamilyReader { CalendarWidgetView(entry: entry, family: $0) }.widgetURL(WidgetLink.report)
        }
        .configurationDisplayName(WidgetText.string("calendarName"))
        .description(WidgetText.string("calendarAbout"))
        .supportedFamilies([.systemMedium, .systemLarge])
        .edgeToEdge()
    }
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

/// 위젯 크기를 읽어 그리는 화면에 넘긴다. 화면은 크기를 인자로 받아 테스트에서도 크기마다 그려 볼 수 있다
private struct FamilyReader<Content: View>: View {
    @Environment(\.widgetFamily) private var family
    @ViewBuilder let content: (WidgetFamily) -> Content

    var body: some View { content(family) }
}

private extension WidgetConfiguration {
    /// 시안은 위젯 가장자리까지 그린다. iOS 17부터 생긴 기본 여백을 끈다.
    /// 대기 모드와 iPad 잠금 화면이 종이색 바탕을 걷어 내면 어두운 글자가 어두운 화면에 묻히므로 바탕을 남긴다
    func edgeToEdge() -> some WidgetConfiguration {
        if #available(iOS 17.0, *) {
            return contentMarginsDisabled().containerBackgroundRemovable(false)
        }
        return self
    }
}
