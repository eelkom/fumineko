import XCTest

/// 위젯이 기기 로컬 날짜로 그날 자료를 고르고 자정마다 바뀌는지. 예시 자료는 `packages/contracts/test/fixtures/widget-snapshot.json`
/// (2026-11-25부터 12-08까지 14일)이고, contracts 테스트가 같은 파일을 zod 모양으로 확인한다
final class WidgetTimelineTests: XCTestCase {
    private var seoul: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Seoul")!
        return calendar
    }

    private func fixture() throws -> WidgetSnapshot {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        return try XCTUnwrap(WidgetSnapshot.decode(Data(contentsOf: url)))
    }

    private func at(_ text: String, _ calendar: Calendar) -> Date {
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd HH:mm:ss"
        return formatter.date(from: text)!
    }

    func testAC7_자정을_넘기면_새_날의_자료로_바뀐다() throws {
        let items = WidgetTimeline.items(now: at("2026-11-27 23:59:30", seoul), snapshot: try fixture(), calendar: seoul)
        XCTAssertEqual(items[0].day?.date, "2026-11-27")
        XCTAssertEqual(items[1].date, at("2026-11-28 00:00:00", seoul))
        XCTAssertEqual(items[1].day?.date, "2026-11-28")
        // 새 날의 후미는 보내기 전이다
        XCTAssertEqual(items[1].day?.fumi.state, .waiting)
        // 자정마다 하나씩, 자료 마지막 날(12-08)을 지난 첫 자정(12-09)까지 둔다
        XCTAssertEqual(items.map { LocalDay.string($0.date, calendar: seoul) }.last, "2026-12-09")
        XCTAssertEqual(items.count, 1 + 12)
    }

    func testAC7_자정은_기기_시간대를_따른다() throws {
        var la = seoul
        la.timeZone = TimeZone(identifier: "America/Los_Angeles")!
        // 서울로는 11-28 오후지만 로스앤젤레스로는 아직 11-27이다
        let now = at("2026-11-28 15:00:00", seoul)
        let items = WidgetTimeline.items(now: now, snapshot: try fixture(), calendar: la)
        XCTAssertEqual(items[0].day?.date, "2026-11-27")
        XCTAssertEqual(items[1].date, at("2026-11-28 00:00:00", la))
    }

    func testAC7_기기_달력이_일본_연호나_불기여도_그레고리력_날짜로_고른다() throws {
        for identifier in [Calendar.Identifier.japanese, .buddhist] {
            var device = Calendar(identifier: identifier)
            device.timeZone = seoul.timeZone
            let items = WidgetTimeline.items(now: at("2026-11-27 23:59:30", seoul), snapshot: try fixture(), calendar: device)
            XCTAssertEqual(items[0].day?.date, "2026-11-27", "\(identifier)")
            XCTAssertEqual(items[1].date, at("2026-11-28 00:00:00", seoul), "\(identifier)")
            XCTAssertEqual(items[1].day?.date, "2026-11-28", "\(identifier)")
            XCTAssertEqual(items.count, 1 + 12, "\(identifier)")
        }
    }

    func testAC7_위젯은_기기_시간대의_그레고리력을_쓴다() {
        XCTAssertEqual(LocalDay.calendar.identifier, .gregorian)
        XCTAssertEqual(LocalDay.calendar.timeZone, TimeZone.current)
    }

    func testAC7_달이_바뀌면_새_달의_달력이_된다() throws {
        let items = WidgetTimeline.items(now: at("2026-11-30 22:00:00", seoul), snapshot: try fixture(), calendar: seoul)
        let november = try XCTUnwrap(items[0].day)
        let december = try XCTUnwrap(items[1].day)
        XCTAssertEqual(november.month.title, "11월의 후미")
        XCTAssertEqual(november.month.days.count, 30)
        XCTAssertEqual(december.date, "2026-12-01")
        XCTAssertEqual(december.month.title, "12월의 후미")
        XCTAssertEqual(december.month.days.count, 31)
        XCTAssertEqual(december.month.days.first?.date, "2026-12-01")
        XCTAssertEqual(december.month.leadingBlanks, 2)
        XCTAssertEqual(december.month.days.filter(\.today).map(\.date), ["2026-12-01"])
    }

    func testAC12_자료가_없으면_빈_상태_하나만_둔다() {
        let items = WidgetTimeline.items(now: at("2026-12-08 09:00:00", seoul), snapshot: nil, calendar: seoul)
        XCTAssertEqual(items.count, 1)
        XCTAssertNil(items[0].day)
    }

    func testAC12_파일이_없거나_깨졌거나_모르는_버전이면_자료_없음이다() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let file = folder.appendingPathComponent(WidgetContract.fileName)

        XCTAssertNil(WidgetSnapshot.load(from: nil), "App Group이 없는 빌드")
        XCTAssertNil(WidgetSnapshot.load(from: folder), "앱을 한 번도 열지 않음")
        try Data("{".utf8).write(to: file)
        XCTAssertNil(WidgetSnapshot.load(from: folder), "깨진 JSON")
        try Data(#"{"version":\#(WidgetContract.version + 1),"locale":"ko","days":[]}"#.utf8).write(to: file)
        XCTAssertNil(WidgetSnapshot.load(from: folder), "모르는 버전")
        let url0 = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url0)) as? [String: Any])
        json["days"] = []
        try JSONSerialization.data(withJSONObject: json).write(to: file)
        XCTAssertNil(WidgetSnapshot.load(from: folder), "날이 없음")

        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        try Data(contentsOf: url).write(to: file)
        XCTAssertEqual(WidgetSnapshot.load(from: folder)?.days.count, 14)
    }

    func testAC7_14일이_지나면_마지막_날_자료에_머문다() throws {
        let snapshot = try fixture()
        let items = WidgetTimeline.items(now: at("2026-12-20 10:00:00", seoul), snapshot: snapshot, calendar: seoul)
        // 다음 자정에 다시 묻도록 하나를 더 두고, 둘 다 마지막 날 모습이다
        XCTAssertEqual(items.count, 2)
        XCTAssertEqual(items.map(\.day?.date), ["2026-12-08", "2026-12-08"])
        XCTAssertEqual(items[1].date, at("2026-12-21 00:00:00", seoul))
    }

    func testAC7_자료의_첫날보다_앞이면_첫날을_보인다() throws {
        let items = WidgetTimeline.items(now: at("2026-11-24 23:00:00", seoul), snapshot: try fixture(), calendar: seoul)
        XCTAssertEqual(items[0].day?.date, "2026-11-25")
        XCTAssertEqual(items[1].day?.date, "2026-11-25")
    }

    func testAC7_자정이_없는_날도_그날의_첫_시각에_바뀐다() throws {
        // 상파울루는 2018-11-04 0시가 1시로 건너뛰었다
        var saoPaulo = Calendar(identifier: .gregorian)
        saoPaulo.timeZone = TimeZone(identifier: "America/Sao_Paulo")!
        let next = try XCTUnwrap(WidgetTimeline.nextMidnight(after: at("2018-11-03 20:00:00", saoPaulo), calendar: saoPaulo))
        XCTAssertEqual(LocalDay.string(next, calendar: saoPaulo), "2018-11-04")
        XCTAssertEqual(saoPaulo.component(.hour, from: next), 1)
    }
}
