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
        for (name, bubble) in [("short", "Got it."), ("long", "Got it. Thank you for the envelope today, see you tomorrow!")] {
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
}
