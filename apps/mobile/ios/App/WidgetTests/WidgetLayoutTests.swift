import SwiftUI
import WidgetKit
import XCTest

/// 위젯 화면이 자료에서 고르는 값(얼굴, 오늘 열, 격자 줄 수, 허리 무늬). 그림 자체는 WidgetRenderTests의 미리 보기로 본다
final class WidgetLayoutTests: XCTestCase {
    private func month(on date: String) throws -> WidgetDay.Month {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "widget-snapshot", withExtension: "json"))
        return try XCTUnwrap(WidgetSnapshot.decode(Data(contentsOf: url))).day(on: date).month
    }

    func testAC1_중간_후미는_보내기_전_보낸_뒤_쉰_날마다_얼굴이_다른_몸_그림을_쓴다() {
        XCTAssertEqual(FumiWidgetView.body(.waiting), "fumi-medium-waiting")
        XCTAssertEqual(FumiWidgetView.body(.sent), "fumi-medium-sent")
        XCTAssertEqual(FumiWidgetView.body(.rested), "fumi-medium-rested")
        // 그림이 위젯 묶음에 있어야 빈 칸으로 그리지 않는다
        for name in ["fumi-medium-waiting", "fumi-medium-sent", "fumi-medium-rested", "fumi-small-waiting", "fumi-small-sent", "face-base", "peek"] {
            XCTAssertNotNil(UIImage(named: name, in: .widget, with: nil), name)
        }
    }

    func testAC2_허리_우표_다섯_칸은_마디_간격으로_위젯_안에_머리_쪽까지_놓인다() {
        let last = FumiBody.firstX + CGFloat(FumiBody.slots - 1) * FumiBody.pitch + FumiBody.stamp.width
        XCTAssertEqual(FumiBody.slots, 5)
        XCTAssertGreaterThanOrEqual(FumiBody.firstX, 0)
        // 마지막 칸 오른쪽 끝은 앞몸(그림 x 340, 위젯 231.7) 앞에서 끝난다
        XCTAssertLessThan(last, 231.7)
        XCTAssertGreaterThan(FumiBody.pitch, FumiBody.stamp.width)
    }

    func testAC2_마디가_적으면_머리_쪽_칸부터_채우고_많으면_최근_다섯만_싣는다() {
        let two = FumiBody.placed(["wave", "dots"])
        XCTAssertEqual(two.map(\.slot), [3, 4])
        XCTAssertEqual(two.map(\.pattern), ["wave", "dots"])
        let seven = FumiBody.placed(["a", "b", "c", "d", "e", "f", "g"])
        XCTAssertEqual(seven.map(\.slot), [0, 1, 2, 3, 4])
        XCTAssertEqual(seven.map(\.pattern), ["c", "d", "e", "f", "g"])
    }

    func testAC2_AC3_말풍선_점은_말풍선과_귀_사이에_있고_말풍선_오른쪽_끝을_넘지_않는다() {
        // 가장 넓은 말풍선: 시안 왼쪽 145.6에서 작은 점이 두 귀 끝(약 255, 302) 사이다
        let small = 145.6 + Bubble.dotX(width: Bubble.maxWidth) + BubbleDots.small.center.x
        XCTAssertGreaterThan(small, 255)
        XCTAssertLessThan(small, 302)
        // 말풍선 테두리(1.94) 아래와 떨어지고, 위젯 왼쪽 위에서 잰 귀 끝(약 85)에 닿지 않는다
        XCTAssertGreaterThan(BubbleDots.big.top, 1.94 / 2 + 2)
        XCTAssertLessThan(8.3 + Bubble.height + BubbleDots.small.bottom, 85 - 5)
        // 125에서 갈린다: 그보다 좁은 말풍선은 오른쪽 끝을 따라온다
        XCTAssertEqual(Bubble.dotX(width: 148), 125)
        XCTAssertEqual(Bubble.dotX(width: 146), 124)
        XCTAssertEqual(Bubble.dotX(width: 60), 38)
        XCTAssertLessThan(Bubble.dotX(width: 60) + BubbleDots.small.right, 60)
    }

    func testAC1_만난_날_줄은_우표나_말풍선_앞에서_끝나고_긴_날_수도_줄일_수_있는_크기_안이다() {
        XCTAssertLessThan(FumiWidgetView.metX + FumiWidgetView.metWidth(.systemSmall), FumiWidgetView.smallStampX)
        XCTAssertLessThan(FumiWidgetView.metX + FumiWidgetView.metWidth(.systemMedium), Bubble.x - 1.94 / 2)
        let font = UIFont.systemFont(ofSize: FumiWidgetView.metSize, weight: .bold)
        for text in ["만난 지 1000일", "1000 days together", "出会って1000日"] {
            let width = (text as NSString).size(withAttributes: [.font: font]).width
            for family in [WidgetFamily.systemSmall, .systemMedium] {
                XCTAssertLessThanOrEqual(width * FumiWidgetView.metMinScale, FumiWidgetView.metWidth(family), text)
            }
        }
    }

    private func handFont(_ locale: String, _ size: HandFont.Size) throws -> UIFont {
        _ = HandFont.font(locale, size)
        let name = locale == "ja" ? "HachiMaruPop-Regular" : "Gaegu-Bold"
        XCTAssertEqual(HandFont.name(locale), name)
        let font = try XCTUnwrap(UIFont(name: name, size: size.points(locale)), name)
        XCTAssertEqual(font.fontName, name)
        return font
    }

    func testAC4_후미의_말에_쓰는_글자가_모두_그_언어의_손글씨_글꼴에_있다() throws {
        for locale in AppMessages.locales {
            let font = try handFont(locale, Bubble.textSize)
            let messages = try AppMessages.load(locale)
            for text in messages.bubbles + messages.letters {
                let characters = Array(text.utf16)
                var glyphs = [CGGlyph](repeating: 0, count: characters.count)
                XCTAssertTrue(CTFontGetGlyphsForCharacters(font, characters, &glyphs, characters.count), "\(locale) \(text)")
            }
        }
    }

    func testAC5_앱의_말풍선_문구는_줄일_수_있는_크기_안에서_잘리지_않는다() throws {
        for locale in AppMessages.locales {
            let font = try handFont(locale, Bubble.textSize)
            let room = Bubble.maxWidth - Bubble.padding(locale) * 2
            for text in try AppMessages.load(locale).bubbles {
                let width = (text as NSString).size(withAttributes: [.font: font]).width
                XCTAssertLessThanOrEqual(width * Bubble.minScale, room, "\(locale) \(text)")
            }
        }
    }

    func testAC5_앱의_소식은_모두_편지_세_줄_안에_든다() throws {
        for locale in AppMessages.locales {
            let font = try handFont(locale, LetterWidgetView.bodySize)
            // 세 줄과 줄 간격이 본문 칸에 들어간다
            XCTAssertLessThanOrEqual(font.lineHeight * 3 + LetterWidgetView.bodyLineSpacing * 2, LetterWidgetView.bodyBox.height, locale)
            for text in try AppMessages.load(locale).letters {
                let box = (text as NSString).boundingRect(
                    with: CGSize(width: LetterWidgetView.bodyBox.width, height: 1000), options: .usesLineFragmentOrigin, attributes: [.font: font], context: nil)
                XCTAssertLessThanOrEqual(box.height, font.lineHeight * 3 + 1, "\(locale) \(text)")
            }
        }
    }

    func testAC3_큰_달력_빼꼼은_오늘_요일_열_가운데에_서고_담장_선은_그림의_담장_자리를_지난다() {
        // 화요일(2열) 가운데는 16 + 47.43 × 2.5 = 134.57, 시안 오늘 막대 가운데 134.5
        let tuesday = CalendarWidgetView.peek(2)
        XCTAssertEqual(tuesday.x + tuesday.width / 2, 134.57, accuracy: 0.01)
        XCTAssertEqual(CalendarWidgetView.peek(0).x + 29.25, 39.71, accuracy: 0.01)
        // 그림 높이 41.97의 48/57.4 지점, 시안 담장 선(104.6)과 1.5 안
        XCTAssertEqual(tuesday.wallY, 103.1, accuracy: 0.05)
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
