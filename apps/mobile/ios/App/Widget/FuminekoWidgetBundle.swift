import SwiftUI
import WidgetKit

/// 홈 화면 위젯 네 가지. 마당, 감정 달력, 편지는 단골 위젯이라 단골이 아니면 예시를 덮은 잠긴 모습이고 누르면 후미 탭이 열린다. 위젯 추가 화면에서는 예시를 그대로 보인다. 자료는 앱이 App Group 폴더에 쓴 JSON 한 벌이고, 그림은 이 확장의 Assets에 있다.
/// 위젯 안에서 누르는 버튼은 없고, 누르면 앱 전용 주소로 앱의 알맞은 화면이 열린다
@main
struct FuminekoWidgetBundle: WidgetBundle {
    var body: some Widget {
        FumiWidget()
        CalendarWidget()
        LetterWidget()
        YardWidget()
    }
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
        StaticConfiguration(kind: "CalendarWidget", provider: SnapshotProvider(regularOnly: true)) { entry in
            FamilyReader { CalendarWidgetView(entry: entry, family: $0) }.widgetURL(WidgetLink.regular(entry, open: WidgetLink.report))
        }
        .configurationDisplayName(WidgetText.string("calendarName"))
        .description(WidgetText.string("calendarAbout"))
        .supportedFamilies([.systemMedium, .systemLarge])
        .edgeToEdge()
    }
}

struct LetterWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LetterWidget", provider: SnapshotProvider(regularOnly: true)) { entry in
            LetterWidgetView(entry: entry).widgetURL(WidgetLink.regular(entry, open: WidgetLink.today))
        }
        .configurationDisplayName(WidgetText.string("letterName"))
        .description(WidgetText.string("letterAbout"))
        .supportedFamilies([.systemMedium])
        .edgeToEdge()
    }
}

/// 한 시간마다 무대가 바뀌는 마당 위젯
struct YardWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YardWidget", provider: SnapshotProvider(hourly: true, regularOnly: true)) { entry in
            FamilyReader { YardWidgetView(entry: entry, family: $0) }.widgetURL(WidgetLink.yard)
        }
        .configurationDisplayName(WidgetText.string("yardName"))
        .description(WidgetText.string("yardAbout"))
        .supportedFamilies([.systemMedium, .systemLarge])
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
