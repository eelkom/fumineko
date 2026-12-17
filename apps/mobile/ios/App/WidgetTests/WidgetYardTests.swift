import SwiftUI
import XCTest

/// 마당 위젯과 잠긴 단골 위젯. 예시 자료는 `packages/contracts/test/fixtures/widget-snapshot.json`이고
/// 날마다 0, 6, 11, 17, 21시에 바뀌는 무대 칸이 있다(11-26과 12-03은 셋이 모이는 날)
final class WidgetYardTests: XCTestCase {
    private var seoul: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Seoul")!
        return calendar
    }

    private func fixture(editing edit: ((inout [String: Any]) -> Void)? = nil) throws -> WidgetSnapshot {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        edit?(&json)
        return try XCTUnwrap(WidgetSnapshot.decode(JSONSerialization.data(withJSONObject: json)))
    }

    private func dangol(_ regular: Bool, until: String?) -> (inout [String: Any]) -> Void {
        { json in json["dangol"] = ["regular": regular, "until": until as Any? ?? NSNull()] }
    }

    private func at(_ text: String) -> Date {
        let formatter = DateFormatter()
        formatter.calendar = seoul
        formatter.timeZone = seoul.timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd HH:mm:ss"
        return formatter.date(from: text)!
    }

    func testAC5_마당_위젯은_한_시간마다_정시에_다시_그린다() throws {
        let items = WidgetTimeline.items(now: at("2026-12-02 17:40:00"), snapshot: try fixture(), calendar: seoul, hourly: true)
        XCTAssertEqual(items.count, 1 + WidgetTimeline.hourlySpan)
        XCTAssertEqual(items[1].date, at("2026-12-02 18:00:00"))
        XCTAssertEqual(items[2].date, at("2026-12-02 19:00:00"))
        // 자정을 넘긴 정시는 새 날의 자료다
        XCTAssertEqual(items[7].date, at("2026-12-03 00:00:00"))
        XCTAssertEqual(items[7].day?.date, "2026-12-03")
    }

    func testAC2_무대_칸은_그_시보다_늦게_시작하는_칸을_고르지_않는다() throws {
        let yard = try fixture().day(on: "2026-12-02").yard
        XCTAssertEqual(yard.slots.map(\.from), [0, 6, 11, 17, 21])
        XCTAssertEqual(yard.slot(hour: 0).sky, .night)
        XCTAssertEqual(yard.slot(hour: 5).from, 0)
        XCTAssertEqual(yard.slot(hour: 6).sky, .morning)
        XCTAssertEqual(yard.slot(hour: 16).sky, .day)
        XCTAssertEqual(yard.slot(hour: 20).sky, .evening)
        // 밤 9시 뒤에는 친구가 집에 갔다
        XCTAssertEqual(yard.slot(hour: 22).friends, [])
    }

    func testAC2_셋이_모인_날_유즈는_포테_왼쪽_뒤로_비킨다() {
        XCTAssertEqual(YardStage.place(.yuzu, gathered: false), YardStage.Place.yuzu)
        XCTAssertEqual(YardStage.place(.yuzu, gathered: true), YardStage.Place.yuzuGathered)
        XCTAssertLessThan(YardStage.Place.yuzuGathered.maxX, YardStage.Place.pote.maxX)
        // 소바는 후미 등 위, 포테와 유즈는 무대 위쪽(우체통 옆, 담장 위)
        XCTAssertTrue(YardStage.Place.fumi.intersects(YardStage.Place.soba))
        XCTAssertLessThan(YardStage.Place.pote.maxY, YardStage.Place.fumi.minY)
    }

    func testAC2_집_간판은_예시에서도_앱_마당과_같은_글이고_간판_칸에_들어간다() throws {
        for locale in AppMessages.locales {
            let home = try AppMessages.load(locale).yard.stage.home
            XCTAssertEqual(try XCTUnwrap(WidgetSnapshot.sample(locale: locale)).yard.home, home)
            _ = HandFont.font(locale, HomeSign.textSize)
            let font = try XCTUnwrap(UIFont(name: HandFont.name(locale), size: HomeSign.textSize.points(locale)))
            let width = (home as NSString).size(withAttributes: [.font: font]).width
            XCTAssertLessThanOrEqual(width * HomeSign.minScale, YardStage.Place.sign.width, locale)
        }
    }

    func testAC3_간판_글이_없는_예전_자료도_읽는다() throws {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        var yard = try XCTUnwrap(json["yard"] as? [String: Any])
        yard["home"] = nil
        json["yard"] = yard
        let old = try XCTUnwrap(WidgetSnapshot.decode(JSONSerialization.data(withJSONObject: json)))
        XCTAssertNil(old.yard.home)
    }

    func testAC1_AC3_무대에_쓰는_그림이_모두_있다() {
        var names = WidgetSky.allCases.map { "yard-sky-\($0.rawValue)" }
        names += WidgetFace.allCases.map { "yard-fumi-\($0.rawValue)" }
        names += WidgetFriend.allCases.map { "yard-friend-\($0.rawValue)" }
        names += WidgetHeadWear.allCases.map { "yard-wear-\($0.rawValue)" }
        names += WidgetNeckWear.allCases.map { "yard-wear-\($0.rawValue)" }
        names += WidgetYardTheme.allCases.map { "yard-theme-\($0.rawValue)" }
        for name in names {
            XCTAssertNotNil(UIImage(named: name, in: .widget, compatibleWith: nil), name)
        }
    }

    /// 시안 액자의 테두리까지 내보내면 무대 둘레와 땅 가운데에 선이 보인다
    func testAC2_테마_그림은_바깥_네_변이_투명하다() throws {
        let edge = 4
        for theme in WidgetYardTheme.allCases {
            let name = "yard-theme-\(theme.rawValue)"
            let image = try XCTUnwrap(UIImage(named: name, in: .widget, compatibleWith: nil)?.cgImage, name)
            XCTAssertEqual([image.width, image.height], [996, 674], name)
            var alpha = [UInt8](repeating: 0, count: image.width * image.height)
            let drawn = alpha.withUnsafeMutableBytes { buffer -> Bool in
                guard let context = CGContext(
                    data: buffer.baseAddress, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width,
                    space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.alphaOnly.rawValue
                ) else { return false }
                context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
                return true
            }
            XCTAssertTrue(drawn, name)
            let painted = alpha.indices.filter { alpha[$0] > 0 }
            let inner = CGRect(x: edge, y: edge, width: image.width - edge * 2, height: image.height - edge * 2)
            let outside = painted.filter { !inner.contains(CGPoint(x: $0 % image.width, y: $0 / image.width)) }
            XCTAssertFalse(painted.isEmpty, "\(name) 눈송이나 꽃잎이 있다")
            XCTAssertEqual(outside.count, 0, "\(name) 바깥 \(edge)px에 칠한 픽셀")
        }
    }

    func testAC4_우표_색은_분위기마다_다르다() {
        let colors = WidgetTone.allCases.map { UIColor(ToneStamp.color($0)).description }
        XCTAssertEqual(Set(colors).count, WidgetTone.allCases.count)
        XCTAssertEqual(ToneStamp.color(.yellow), FuminekoColor.mood4)
    }

    func testAC4_큰_위젯은_제목을_한_줄로_싣는다() {
        XCTAssertEqual(YardWidgetView.oneLine("포테가\n놀러 왔어요", locale: "ko"), "포테가 놀러 왔어요")
        XCTAssertEqual(YardWidgetView.oneLine("ポテが\n遊びに来たよ", locale: "ja"), "ポテが遊びに来たよ")
    }

    func testAC4_시각_글은_기기_시각의_시를_고른다() throws {
        let snapshot = try fixture()
        XCTAssertEqual(snapshot.hourText(at: at("2026-12-02 18:30:00"), calendar: seoul), snapshot.yard.hours[18])
        XCTAssertEqual(snapshot.hourText(at: at("2026-12-02 00:10:00"), calendar: seoul), snapshot.yard.hours[0])
    }

    func testAC6_단골이_아니면_잠기고_자료가_없으면_빈_상태다() throws {
        let free = try fixture(editing: dangol(false, until: nil))
        let day = free.day(on: "2026-12-02")
        XCTAssertTrue(SnapshotEntry(date: Date(), day: day, snapshot: free).locked)
        XCTAssertFalse(SnapshotEntry(date: Date(), day: day, snapshot: try fixture()).locked)
        XCTAssertFalse(SnapshotEntry(date: Date(), day: nil, snapshot: nil).locked)
        let entry = SnapshotEntry(date: Date(), day: day, snapshot: free)
        XCTAssertEqual(WidgetLink.regular(entry, open: WidgetLink.report), WidgetLink.yard)
    }

    func testAC4_예시는_세_언어마다_있고_잠기지_않은_저녁이다() throws {
        for locale in ["ko", "en", "ja"] {
            let sample = try XCTUnwrap(SnapshotEntry.sample(locale: locale), locale)
            XCTAssertEqual(sample.snapshot?.locale, locale)
            XCTAssertFalse(sample.locked, locale)
            XCTAssertEqual(LocalDay.calendar.component(.hour, from: sample.date), 18, locale)
            XCTAssertEqual(sample.day?.yard.slot(hour: 18).friends, [.soba], locale)
        }
        XCTAssertEqual(SnapshotEntry.sample(locale: "fr")?.snapshot?.locale, "en")
    }

    func testAC2_잠긴_위젯의_덮개_아래는_자기_기록이_아니라_예시다() throws {
        for locale in ["ko", "en", "ja"] {
            let free = try fixture(editing: { json in
                self.dangol(false, until: nil)(&json)
                json["locale"] = locale
            })
            let locked = SnapshotEntry(date: Date(), day: free.day(on: "2026-12-02"), snapshot: free)
            XCTAssertTrue(locked.locked)
            let under = try XCTUnwrap(locked.underCover)
            XCTAssertEqual(under.snapshot, WidgetSnapshot.sample(locale: locale))
            XCTAssertEqual(under.day, under.snapshot?.days.first)
            XCTAssertNotEqual(under.day, locked.day)
            XCTAssertFalse(under.locked)
        }
    }

    func testAC1_위젯_추가_화면은_단골이_아니면_예시를_보인다() throws {
        let free = try fixture(editing: dangol(false, until: nil))
        let locked = SnapshotEntry(date: Date(), day: free.day(on: "2026-12-02"), snapshot: free)
        let empty = SnapshotEntry(date: Date(), day: nil)

        // 앱 자료가 있으면 앱 언어, 없으면 기기 언어다
        let shown = SnapshotEntry.preview(locked, regularOnly: true, deviceLocale: "ja")
        XCTAssertFalse(shown.locked)
        XCTAssertEqual(shown.snapshot, WidgetSnapshot.sample(locale: free.locale))
        XCTAssertEqual(SnapshotEntry.preview(empty, regularOnly: true, deviceLocale: "ja").snapshot?.locale, "ja")
    }

    func testAC1_위젯_추가_화면에서_단골과_후미_위젯은_자기_자료다() throws {
        let regular = try fixture()
        let open = SnapshotEntry(date: Date(), day: regular.day(on: "2026-12-02"), snapshot: regular)
        XCTAssertEqual(SnapshotEntry.preview(open, regularOnly: true, deviceLocale: "ko").snapshot, regular)

        let free = try fixture(editing: dangol(false, until: nil))
        let fumi = SnapshotEntry(date: Date(), day: free.day(on: "2026-12-02"), snapshot: free)
        XCTAssertEqual(SnapshotEntry.preview(fumi, regularOnly: false, deviceLocale: "ko").snapshot, free)
        XCTAssertNil(SnapshotEntry.preview(SnapshotEntry(date: Date(), day: nil), regularOnly: false, deviceLocale: "ko").day)
    }

    func testAC7_단골이_끝나는_시각에_앱을_열지_않아도_잠긴다() throws {
        // 서울 12-02 20:30이 끝나는 시각
        let snapshot = try fixture(editing: dangol(true, until: "2026-12-02T11:30:00.000Z"))
        XCTAssertTrue(snapshot.isRegular(at: at("2026-12-02 20:29:59")))
        XCTAssertFalse(snapshot.isRegular(at: at("2026-12-02 20:30:00")))

        for hourly in [false, true] {
            let items = WidgetTimeline.items(now: at("2026-12-02 17:40:00"), snapshot: snapshot, calendar: seoul, hourly: hourly)
            XCTAssertTrue(items.contains { $0.date == at("2026-12-02 20:30:00") }, "hourly \(hourly)")
            XCTAssertEqual(items.map(\.date), items.map(\.date).sorted())
        }
        // 이미 지난 끝 시각은 더하지 않는다
        let past = WidgetTimeline.items(now: at("2026-12-02 21:00:00"), snapshot: snapshot, calendar: seoul, hourly: true)
        XCTAssertEqual(past.count, 1 + WidgetTimeline.hourlySpan)
    }

    func testAC7_소수점_없는_끝_시각도_읽는다() throws {
        let snapshot = try fixture(editing: dangol(true, until: "2026-12-02T11:30:00Z"))
        XCTAssertFalse(snapshot.isRegular(at: at("2026-12-02 20:30:00")))
    }

    private func fixtureJSON() throws -> [String: Any] {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
    }

    private func decode(_ json: [String: Any]) throws -> WidgetSnapshot? {
        WidgetSnapshot.decode(try JSONSerialization.data(withJSONObject: json))
    }

    func testAC8_마당_칸이_빈_날이_있으면_자료_없음이다() throws {
        var json = try fixtureJSON()
        var days = json["days"] as! [[String: Any]]
        var yard = days[0]["yard"] as! [String: Any]
        yard["slots"] = []
        days[0]["yard"] = yard
        json["days"] = days
        XCTAssertNil(try decode(json))
    }

    func testAC8_단골_여부가_없으면_자료_없음이다() throws {
        var json = try fixtureJSON()
        XCTAssertNotNil(try decode(json))
        json.removeValue(forKey: "dangol")
        XCTAssertNil(try decode(json))
    }

    func testAC8_예전_판_자료는_자료_없음이다() throws {
        // 2판은 단골 여부와 마당 자료가 없고 버전이 2다
        var json = try fixtureJSON()
        json["version"] = WidgetContract.version - 1
        XCTAssertNil(try decode(json), "버전만 예전")
        json.removeValue(forKey: "dangol")
        json.removeValue(forKey: "yard")
        json.removeValue(forKey: "lock")
        var days = json["days"] as! [[String: Any]]
        for index in days.indices { days[index].removeValue(forKey: "yard") }
        json["days"] = days
        XCTAssertNil(try decode(json), "2판 모양")
    }
}
