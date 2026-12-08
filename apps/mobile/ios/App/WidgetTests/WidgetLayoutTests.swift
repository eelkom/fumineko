import XCTest

/// 위젯 화면이 자료에서 고르는 값(얼굴, 오늘 열, 격자 줄 수, 허리 무늬). 그림 자체는 WidgetRenderTests의 미리 보기로 본다
final class WidgetLayoutTests: XCTestCase {
    private func month(on date: String) throws -> WidgetDay.Month {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        return try XCTUnwrap(WidgetSnapshot.decode(Data(contentsOf: url))).day(on: date).month
    }

    func testAC1_AC2_보내기_전에는_기본_얼굴_보낸_뒤에는_몸_그림의_반가운_얼굴_쉰_날에는_쉬는_얼굴이다() {
        XCTAssertEqual(FumiWidgetView.face(.waiting), "face-base")
        XCTAssertNil(FumiWidgetView.face(.sent))
        XCTAssertEqual(FumiWidgetView.face(.rested), "face-rest")
    }

    func testAC4_후미는_오늘_요일_열에서_내다보고_격자는_앞_빈칸까지_센다() throws {
        // 2026-12-08은 화요일, 12월 1일 앞 빈칸 둘, 31일이면 다섯 줄
        let december = try month(on: "2026-12-08")
        XCTAssertEqual(CalendarWidgetView.todayColumn(december), 2)
        XCTAssertEqual(CalendarWidgetView.rows(december), 5)
        // 2026-11-30은 월요일, 11월은 일요일에 시작해 다섯 줄
        let november = try month(on: "2026-11-30")
        XCTAssertEqual(CalendarWidgetView.todayColumn(november), 1)
        XCTAssertEqual(CalendarWidgetView.rows(november), 5)
    }

    func testAC2_허리_무늬는_계약의_무늬_이름과_기분을_따른다() {
        XCTAssertEqual(WidgetPattern(rawValue: "wave")?.mood, 1)
        XCTAssertEqual(WidgetPattern(rawValue: "hearts")?.mood, 5)
        XCTAssertNil(WidgetPattern.gift.mood)
        XCTAssertTrue(WidgetPattern(rawValue: "galaxy")?.isEpic == true)
        XCTAssertFalse(WidgetPattern.focus.isEpic)
        XCTAssertNil(WidgetPattern(rawValue: "unknown"))
    }
}
