import Foundation
import XCTest

/// 앱 문구(`packages/i18n/messages`) 가운데 위젯에서 후미가 하는 말. 위젯 자료를 만들 때처럼 일본어 줄바꿈 표시는 뺀다
struct AppMessages: Decodable {
    struct Today: Decodable { let bubble: [String: String] }
    struct News: Decodable { let items: [String: String] }
    struct Widget: Decodable { let newsOff: String }
    struct Character: Decodable { let fumi: String }
    struct Yard: Decodable {
        struct Stage: Decodable { let home: String }
        let stage: Stage
    }
    let yard: Yard
    let today: Today
    let news: News
    let widget: Widget
    let character: Character

    static let locales = ["ko", "en", "ja"]

    static func load(_ locale: String) throws -> AppMessages {
        let url = try XCTUnwrap(Bundle.widget.url(forResource: locale, withExtension: "json"), locale)
        return try JSONDecoder().decode(AppMessages.self, from: Data(contentsOf: url))
    }

    /// 위젯 말풍선은 첫 줄만 싣는다
    var bubbles: [String] { today.bubble.values.map { Self.plain(String($0.split(separator: "\n")[0])) }.sorted() }
    /// 날마다의 소식과, 소식을 끈 사람의 편지(기본 이름으로 채운다)
    var letters: [String] { news.items.values.map(Self.plain).sorted() + [widget.newsOff.replacingOccurrences(of: "{name}", with: character.fumi)] }

    private static func plain(_ text: String) -> String { text.replacingOccurrences(of: "\u{200B}", with: "") }
}
