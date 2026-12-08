import SwiftUI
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

/// 허리 우표 한 칸을 그려 칠해진 범위를 잰다. 바탕과 점선은 마디 자리 크기 안에만 있어야 마디 사이 틈과 허리 위아래 몸 여백이 남는다
@MainActor
final class BandStampTests: XCTestCase {
    /// 투명 여백을 두르고 그려, 알파가 있는 픽셀의 범위를 pt로 돌려준다
    private func paintedBounds(_ pattern: WidgetPattern, margin: CGFloat = 8) throws -> CGRect {
        let slot = FumiBody.stamp
        let scale: CGFloat = 3
        let renderer = ImageRenderer(content: BandStamp(pattern: pattern)
            .frame(width: slot.width, height: slot.height)
            .padding(margin))
        renderer.scale = scale
        let image = try XCTUnwrap(renderer.cgImage)
        let width = image.width, height = image.height
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        let context = try XCTUnwrap(CGContext(data: &pixels, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                                              space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        var minX = width, minY = height, maxX = -1, maxY = -1
        for y in 0 ..< height {
            for x in 0 ..< width where pixels[(y * width + x) * 4 + 3] > 8 {
                minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
            }
        }
        XCTAssertGreaterThanOrEqual(maxX, 0, "칠한 픽셀이 없다")
        return CGRect(x: CGFloat(minX) / scale - margin, y: CGFloat(minY) / scale - margin,
                      width: CGFloat(maxX - minX + 1) / scale, height: CGFloat(maxY - minY + 1) / scale)
    }

    func testAC1_AC2_허리_우표_바탕과_점선은_마디_자리_크기_안에_그린다() throws {
        let slot = FumiBody.stamp
        // 기록 마디(기분 바탕), 선물 마디, 집중 마디
        for pattern in [WidgetPattern.wave, .hearts, .gift, .focus] {
            let painted = try paintedBounds(pattern)
            XCTAssertEqual(painted.minX, 0, accuracy: 0.5, "\(pattern)")
            XCTAssertEqual(painted.minY, 0, accuracy: 0.5, "\(pattern)")
            // 자리 끝이 픽셀 경계에 걸리면 가장자리 반투명 픽셀까지 세므로 1pt(3픽셀)까지 둔다. 무늬 크기로 커지면 폭이 약 3.7pt 커진다
            XCTAssertEqual(painted.width, slot.width, accuracy: 1, "\(pattern)")
            XCTAssertEqual(painted.height, slot.height, accuracy: 1, "\(pattern)")
        }
    }
}
