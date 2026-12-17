import SwiftUI
import WidgetKit
import XCTest

/// 위젯 다섯과 빈 상태를 실제 그림과 함께 PNG로 그려 시안과 눈으로 맞춰 보는 도구. 그리는 데 오래 걸리고(기기 그래픽 준비),
/// 첫 그림이 시간 초과로 비는 일이 있어 평소에는 건너뛴다. `TEST_RUNNER_WIDGET_PREVIEW_DIR=<폴더>`를 주고 돌리면 그 폴더에 남긴다
@MainActor
final class WidgetRenderTests: XCTestCase {
    override func setUpWithError() throws {
        try XCTSkipIf(ProcessInfo.processInfo.environment["WIDGET_PREVIEW_DIR"] == nil, "미리 보기 폴더를 줄 때만 그린다")
    }

    private func snapshot(editing edit: ((inout [String: Any]) -> Void)? = nil) throws -> WidgetSnapshot {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        edit?(&json)
        return try XCTUnwrap(WidgetSnapshot.decode(JSONSerialization.data(withJSONObject: json)))
    }

    private var folder: URL {
        URL(fileURLWithPath: ProcessInfo.processInfo.environment["WIDGET_PREVIEW_DIR"] ?? NSTemporaryDirectory())
    }

    private func render<V: View>(_ name: String, _ size: CGSize, _ view: V) throws {
        let renderer = ImageRenderer(content: view.frame(width: size.width, height: size.height).background(FuminekoColor.bg))
        renderer.scale = 3
        let image = try XCTUnwrap(renderer.uiImage, name)
        XCTAssertEqual(image.size, size, name)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try XCTUnwrap(image.pngData(), name).write(to: folder.appendingPathComponent("\(name).png"))
    }

    func testAC1_AC2_후미_위젯을_보내기_전_보낸_뒤_쉰_날로_그린다() throws {
        let data = try snapshot()
        let sent = data.day(on: "2026-11-25")
        let waiting = data.day(on: "2026-12-08")
        let rested = try snapshot { json in
            var days = json["days"] as! [[String: Any]]
            var fumi = days[0]["fumi"] as! [String: Any]
            fumi["state"] = "rested"
            fumi["stamp"] = "rest"
            fumi["status"] = "오늘은 쉬어 가요"
            days[0]["fumi"] = fumi
            json["days"] = days
        }.day(on: "2026-11-25")
        XCTAssertEqual(sent.fumi.state, .sent)
        XCTAssertEqual(waiting.fumi.state, .waiting)
        for (state, day) in [("waiting", waiting), ("sent", sent), ("rested", rested)] {
            let entry = SnapshotEntry(date: Date(), day: day)
            try render("fumi-small-\(state)", WidgetSize.small, FumiWidgetView(entry: entry, family: .systemSmall))
            try render("fumi-medium-\(state)", WidgetSize.medium, FumiWidgetView(entry: entry, family: .systemMedium))
        }
    }

    func testAC2_긴_말풍선은_최대_폭_안에서_글자를_줄인다() throws {
        for (name, bubble) in [("short", "Got it."), ("welcome", "반가워, 난 후미냥!\n편지 주면 꼭 답장할게."), ("long", "Got it. Thank you for the envelope today, see you tomorrow!")] {
            let day = try snapshot { json in
                var days = json["days"] as! [[String: Any]]
                var fumi = days[0]["fumi"] as! [String: Any]
                fumi["bubble"] = bubble
                days[0]["fumi"] = fumi
                json["days"] = days
            }.day(on: "2026-11-25")
            try render("fumi-medium-bubble-\(name)", WidgetSize.medium, FumiWidgetView(entry: SnapshotEntry(date: Date(), day: day), family: .systemMedium))
        }
    }

    func testAC4_AC5_후미의_말을_세_언어의_앱_문구로_그린다() throws {
        for locale in AppMessages.locales {
            let messages = try AppMessages.load(locale)
            let sign = try XCTUnwrap(WidgetSnapshot.sample(locale: locale)?.days[0].letter).sign
            func entry(bubble: String, letter: String) throws -> SnapshotEntry {
                let data = try snapshot { json in
                    json["locale"] = locale
                    var days = json["days"] as! [[String: Any]]
                    var fumi = days[0]["fumi"] as! [String: Any]
                    fumi["bubble"] = bubble
                    days[0]["fumi"] = fumi
                    var note = days[0]["letter"] as! [String: Any]
                    note["body"] = letter
                    note["sign"] = sign
                    days[0]["letter"] = note
                    json["days"] = days
                }
                return SnapshotEntry(date: Date(), day: data.days[0], snapshot: data)
            }
            let longest = messages.letters.max { $0.count < $1.count }!
            for (index, bubble) in messages.bubbles.enumerated() {
                try render("hand-\(locale)-bubble-\(index)", WidgetSize.medium, FumiWidgetView(entry: entry(bubble: bubble, letter: longest), family: .systemMedium))
            }
            try render("hand-\(locale)-letter", WidgetSize.medium, LetterWidgetView(entry: entry(bubble: messages.bubbles[0], letter: longest)))
        }
    }

    func testAC3_AC4_AC5_감정_달력을_이번_주와_이번_달로_그린다() throws {
        let data = try snapshot()
        for date in ["2026-11-30", "2026-12-08"] {
            let entry = SnapshotEntry(date: Date(), day: data.day(on: date))
            try render("calendar-medium-\(date)", WidgetSize.medium, CalendarWidgetView(entry: entry, family: .systemMedium))
            try render("calendar-large-\(date)", WidgetSize.large, CalendarWidgetView(entry: entry, family: .systemLarge))
        }
    }

    func testAC6_편지를_세_줄에서_줄여_그린다() throws {
        let data = try snapshot()
        for date in ["2026-11-25", "2026-11-27"] {
            try render("letter-\(date)", WidgetSize.medium, LetterWidgetView(entry: SnapshotEntry(date: Date(), day: data.day(on: date))))
        }
    }

    func testAC12_자료가_없으면_모든_위젯이_빈_상태를_그린다() throws {
        let empty = SnapshotEntry(date: Date(), day: nil)
        try render("empty-small", WidgetSize.small, FumiWidgetView(entry: empty, family: .systemSmall))
        try render("empty-medium", WidgetSize.medium, CalendarWidgetView(entry: empty, family: .systemMedium))
        try render("empty-large", WidgetSize.large, CalendarWidgetView(entry: empty, family: .systemLarge))
        try render("empty-letter", WidgetSize.medium, LetterWidgetView(entry: empty))
    }

    private func seoul(_ text: String) -> Date {
        let formatter = DateFormatter()
        formatter.timeZone = LocalDay.calendar.timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd HH:mm"
        return formatter.date(from: text)!
    }

    /// 시안의 세 장(기본 저녁 포테, 눈 테마와 모자, 밤)과 벚꽃 테마, 셋이 모인 날
    func testAC1_AC2_AC3_AC4_마당_위젯을_기본_겨울_밤으로_그린다() throws {
        let base = try snapshot()
        let winter = try snapshot { json in
            var days = json["days"] as! [[String: Any]]
            var yard = days[2]["yard"] as! [String: Any]
            yard["head"] = "hat"
            yard["neck"] = "scarf"
            yard["theme"] = "snow"
            var slots = yard["slots"] as! [[String: Any]]
            for index in slots.indices where slots[index]["sky"] as? String != "night" {
                slots[index]["tone"] = "winter"
                slots[index]["title"] = "눈 오는 날\n마당이에요"
            }
            yard["slots"] = slots
            days[2]["yard"] = yard
            json["days"] = days
        }
        let blossom = try snapshot { json in
            var days = json["days"] as! [[String: Any]]
            var yard = days[2]["yard"] as! [String: Any]
            yard["theme"] = "blossom"
            var slots = yard["slots"] as! [[String: Any]]
            for index in slots.indices { slots[index]["tone"] = "blossom" }
            yard["slots"] = slots
            days[2]["yard"] = yard
            json["days"] = days
        }
        let cases: [(String, WidgetSnapshot, String)] = [
            ("base", base, "2026-11-27 18:00"),
            ("winter", winter, "2026-11-27 18:00"),
            ("blossom", blossom, "2026-11-27 18:00"),
            ("night", base, "2026-11-27 22:00"),
            ("gathering", base, "2026-11-26 12:00"),
        ]
        for (name, data, time) in cases {
            let date = seoul(time)
            let entry = SnapshotEntry(date: date, day: data.day(on: LocalDay.string(date, calendar: LocalDay.calendar)), snapshot: data)
            try render("yard-medium-\(name)", WidgetSize.medium, YardWidgetView(entry: entry, family: .systemMedium))
            try render("yard-large-\(name)", WidgetSize.large, YardWidgetView(entry: entry, family: .systemLarge))
        }
    }

    func testAC6_단골이_아니면_단골_위젯을_잠근_모습으로_그린다() throws {
        let data = try snapshot { json in json["dangol"] = ["regular": false, "until": NSNull()] }
        let entry = SnapshotEntry(date: Date(), day: data.day(on: "2026-11-27"), snapshot: data)
        try render("locked-yard-medium", WidgetSize.medium, YardWidgetView(entry: entry, family: .systemMedium))
        try render("locked-yard-large", WidgetSize.large, YardWidgetView(entry: entry, family: .systemLarge))
        try render("locked-calendar-medium", WidgetSize.medium, CalendarWidgetView(entry: entry, family: .systemMedium))
        try render("locked-calendar-large", WidgetSize.large, CalendarWidgetView(entry: entry, family: .systemLarge))
        try render("locked-letter", WidgetSize.medium, LetterWidgetView(entry: entry))
        for locale in ["en", "ja"] {
            let other = try snapshot { json in
                json["dangol"] = ["regular": false, "until": NSNull()]
                json["locale"] = locale
                var lock = json["lock"] as! [String: Any]
                lock["body"] = locale == "en" ? "Regulars only" : "常連さん専用"
                lock["action"] = locale == "en" ? "Tap to see regular perks" : "タップして常連さんの特典を見る"
                json["lock"] = lock
            }
            let entry = SnapshotEntry(date: Date(), day: other.day(on: "2026-11-27"), snapshot: other)
            try render("locked-yard-medium-\(locale)", WidgetSize.medium, YardWidgetView(entry: entry, family: .systemMedium))
        }
        // 위젯 추가 화면의 예시
        let sample = try XCTUnwrap(SnapshotEntry.sample(locale: "ko"))
        try render("sample-yard-medium", WidgetSize.medium, YardWidgetView(entry: sample, family: .systemMedium))
        // 후미 위젯은 단골이 아니어도 그대로다
        try render("unlocked-fumi-medium", WidgetSize.medium, FumiWidgetView(entry: entry, family: .systemMedium))
    }
}
