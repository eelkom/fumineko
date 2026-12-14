// pnpm gen이 packages/contracts의 widget 계약에서 만든다. 손으로 고치지 않는다.

/// 앱과 위젯이 주고받는 JSON 한 벌의 파일 이름과 모양 버전
enum WidgetContract {
    static let fileName = "widget.json"
    static let version = 3
}

/// 우표 종류. 기분 우표, 달 우표, 빈 우표 틀, 우표 없이 날짜만
enum WidgetStamp: String, Decodable, CaseIterable {
    case mood1, mood2, mood3, mood4, mood5, rest, frame, blank
}

/// 허리 우표 무늬. 기분 무늬, 선물, 집중, 특별 무늬
enum WidgetPattern: String, CaseIterable {
    case ribbon, zigzag, wave, dots, stripe, knit, hearts, galaxy, rainbow, gold

    static let gift = WidgetPattern.ribbon
    static let focus = WidgetPattern.zigzag

    /// 기분 무늬면 그 기분(1~5), 아니면 nil
    var mood: Int? {
        switch self {
        case .wave: return 1
        case .dots: return 2
        case .stripe: return 3
        case .knit: return 4
        case .hearts: return 5
        default: return nil
        }
    }

    /// 바탕색 없이 무늬 그림만 있는 특별 무늬
    var isEpic: Bool { [.galaxy, .rainbow, .gold].contains(self) }
}

/// 마당 위젯 무대의 하늘(시간대)
enum WidgetSky: String, Decodable, CaseIterable {
    case morning, day, evening, night
}

/// 마당 위젯 후미 표정. 그림 이름은 yard-fumi-<표정>
enum WidgetFace: String, Decodable, CaseIterable {
    case base, hard, meh, okay, good, great, reply, rest, sleep
}

/// 마당에 놀러 오는 친구. 그림 이름은 yard-friend-<친구>
enum WidgetFriend: String, Decodable, CaseIterable {
    case soba, pote, yuzu
}

/// 마당 위젯 캡션 우표 색
enum WidgetTone: String, Decodable, CaseIterable {
    case yellow, winter, night, blossom
}

/// 짧은 후미가 머리와 목에 입는 옷. 그림 이름은 yard-wear-<옷>
enum WidgetHeadWear: String, Decodable, CaseIterable {
    case hat, beret, nightcap, pin, ribbon
}

enum WidgetNeckWear: String, Decodable, CaseIterable {
    case scarf, greenScarf
}

/// 마당 테마. 그림 이름은 yard-theme-<테마>
enum WidgetYardTheme: String, Decodable, CaseIterable {
    case snow, blossom
}
