package com.fumineko.app.widget

import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.fumineko.app.generated.FuminekoColor
import com.fumineko.app.generated.WidgetFace
import com.fumineko.app.generated.WidgetFriend
import com.fumineko.app.generated.WidgetHeadWear
import com.fumineko.app.generated.WidgetNeckWear
import com.fumineko.app.generated.WidgetPattern
import com.fumineko.app.generated.WidgetSky
import com.fumineko.app.generated.WidgetStamp
import com.fumineko.app.generated.WidgetYardTheme
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale

/**
 * 위젯을 실제로 그려 본다. 그린 그림은 기기의 `Android/data/com.fumineko.app/files/widgets`에 남고,
 * 이름이 preview로 시작하는 것은 위젯 고르기 화면의 예시 그림(`widget_preview_<위젯>`)의 원본이다
 */
@RunWith(AndroidJUnit4::class)
class WidgetRenderTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val painter = WidgetPainter(context)
    private val folder = File(context.getExternalFilesDir(null), "widgets").apply { mkdirs() }
    private val zone = ZoneId.of("Asia/Seoul")
    private val snapshot = checkNotNull(WidgetSnapshot.decode(testAsset("widget-snapshot.json")))

    private fun testAsset(name: String) = instrumentation.context.assets.open(name).bufferedReader().use { it.readText() }

    private fun moment(kind: WidgetKind, date: String = "2026-12-08", hour: Int = 18, snapshot: WidgetSnapshot? = this.snapshot, locked: Boolean = false) =
        WidgetMoment(kind, snapshot, LocalDate.parse(date).atTime(hour, 0).atZone(zone), locked)

    private fun draw(name: String, moment: WidgetMoment, shape: WidgetShape, with: WidgetPainter = painter): Bitmap =
        with.draw(moment, shape.width, shape.height, density = 2f).also { save(name, it) }

    private fun save(name: String, bitmap: Bitmap) = File(folder, "$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }

    private fun WidgetSnapshot.withDay(change: (WidgetDay) -> WidgetDay) = copy(days = listOf(change(days.last())))

    @Test
    fun AC2_계약에_있는_그림이_모두_앱_묶음에_있다() {
        val art = WidgetArt(context)
        val names = WidgetStamp.entries.filter { it != WidgetStamp.blank }.map { "stamp-$it" } + WidgetSky.entries.map { "yard-sky-$it" } +
            WidgetFace.entries.map { "yard-fumi-$it" } + WidgetFriend.entries.map { "yard-friend-$it" } + WidgetYardTheme.entries.map { "yard-theme-$it" } +
            WidgetHeadWear.entries.map { "yard-wear-$it" } + WidgetNeckWear.entries.map { "yard-wear-$it" } +
            WidgetDay.FumiState.entries.map { "fumi-medium-$it" } + listOf("fumi-small-sent", "fumi-small-waiting", "face-base", "peek")
        for (name in names) assertTrue(name, art.image(name).width > 0)
    }

    @Test
    fun AC2_네_위젯을_크기와_상태마다_그린다() {
        for (state in WidgetDay.FumiState.entries) {
            val day = snapshot.withDay { it.copy(fumi = it.fumi.copy(state = state, band = WidgetPattern.entries.take(5))) }
            draw("fumi-small-$state", moment(WidgetKind.FUMI, snapshot = day), WidgetShape.SMALL)
            draw("fumi-medium-$state", moment(WidgetKind.FUMI, snapshot = day), WidgetShape.MEDIUM)
        }
        val rare = snapshot.withDay { it.copy(fumi = it.fumi.copy(band = WidgetPattern.entries.takeLast(5))) }
        draw("fumi-medium-rare", moment(WidgetKind.FUMI, snapshot = rare), WidgetShape.MEDIUM)
        draw("calendar-medium", moment(WidgetKind.CALENDAR), WidgetShape.MEDIUM)
        draw("calendar-large", moment(WidgetKind.CALENDAR), WidgetShape.LARGE)
        draw("letter", moment(WidgetKind.LETTER), WidgetShape.MEDIUM)
        for (hour in listOf(7, 14, 18, 22)) draw("yard-medium-$hour", moment(WidgetKind.YARD, hour = hour), WidgetShape.MEDIUM)
        val dressed = snapshot.withDay { day ->
            val all = day.yard.slots.map { it.copy(friends = WidgetFriend.entries) }
            day.copy(yard = day.yard.copy(head = WidgetHeadWear.nightcap, neck = WidgetNeckWear.scarf, theme = WidgetYardTheme.snow, slots = all))
        }
        draw("yard-large-22", moment(WidgetKind.YARD, hour = 22, snapshot = dressed), WidgetShape.LARGE)
        draw("yard-large-18", moment(WidgetKind.YARD), WidgetShape.LARGE)
    }

    @Test
    fun AC2_여섯_줄인_달도_아래에서_잘리지_않는다() {
        val six = snapshot.withDay { it.copy(month = it.month.copy(leadingBlanks = 6)) }
        val bitmap = draw("calendar-large-six", moment(WidgetKind.CALENDAR, snapshot = six), WidgetShape.LARGE)
        for (x in 0 until bitmap.width) assertEquals(FuminekoColor.bg, bitmap.getPixel(x, bitmap.height - 1))
    }

    @Test
    fun AC2_남는_자리는_종이색이고_후미는_늘_왼쪽_끝에서_나온다() {
        for ((name, width, height) in listOf(Triple("wide", 700f, 170f), Triple("tall", 364f, 290f))) {
            val bitmap = painter.draw(moment(WidgetKind.FUMI), width, height, density = 2f).also { save("fumi-$name", it) }
            assertTrue(name, (0 until bitmap.height).any { bitmap.getPixel(0, it) != FuminekoColor.bg })
            assertTrue(name, (0 until bitmap.height).all { bitmap.getPixel(bitmap.width - 1, it) == FuminekoColor.bg })
        }
    }

    @Test
    fun AC2_큰_위젯도_시스템이_받는_크기_안에서_그린다() {
        val bitmap = painter.draw(moment(WidgetKind.YARD), 800f, 840f, density = 4f)
        assertTrue(bitmap.width.toLong() * bitmap.height <= 1_500_000)
        assertEquals(800f / 840, bitmap.width.toFloat() / bitmap.height, 0.01f)
    }

    @Test
    fun AC6_잠긴_위젯은_자기_기록_대신_예시를_덮는다() {
        val shapes = mapOf(WidgetKind.YARD to WidgetShape.LARGE, WidgetKind.CALENDAR to WidgetShape.MEDIUM, WidgetKind.LETTER to WidgetShape.MEDIUM)
        for ((kind, shape) in shapes) {
            val locked = draw("locked-$kind", moment(kind, locked = true), shape)
            val other = draw("locked-$kind", moment(kind, date = "2026-11-26", hour = 3, locked = true), shape)
            assertTrue("$kind 자료와 시각이 달라도 같은 그림이다", locked.sameAs(other))
            assertNotEquals(FuminekoColor.bg, locked.getPixel(2, 2))
        }
    }

    @Test
    fun AC1_AC9_예시와_빈_상태를_기기_언어로_그린다() {
        for (locale in listOf("ko", "en", "ja")) {
            val localized = context.createConfigurationContext(Configuration(context.resources.configuration).apply { setLocale(Locale.forLanguageTag(locale)) })
            val here = WidgetPainter(localized)
            assertEquals(locale, deviceLocale(localized.resources))
            for (kind in WidgetKind.entries) {
                draw("preview-$locale-${kind.name.lowercase()}", WidgetMoment.sample(kind, here.sampleFor(locale), moment(kind).now), WidgetShape.MEDIUM, here)
            }
            draw("empty-$locale-small", moment(WidgetKind.FUMI, snapshot = null), WidgetShape.SMALL, here)
            draw("empty-$locale-medium", moment(WidgetKind.LETTER, snapshot = null), WidgetShape.MEDIUM, here)
            draw("empty-$locale-large", moment(WidgetKind.YARD, snapshot = null), WidgetShape.LARGE, here)
        }
    }

    /** 앱 문구. 위젯 자료를 만들 때처럼 일본어 줄바꿈 표시는 뺀다 */
    private fun messages(locale: String) = JSONObject(testAsset("$locale.json").replace("\\u200B", "").replace("​", ""))

    private fun JSONObject.values() = keys().asSequence().map { getString(it) }.toList()

    private fun canvas(locale: String) = WidgetCanvas(android.graphics.Canvas(Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)), WidgetArt(context), locale)

    @Test
    fun AC2_앱의_말풍선과_소식이_모두_자리에_든다() {
        for (locale in listOf("ko", "en", "ja")) {
            val messages = messages(locale)
            val bubble = canvas(locale).hand(BUBBLE_TEXT, Color.BLACK)
            for (text in messages.getJSONObject("today").getJSONObject("bubble").values().map { it.substringBefore("\n") }) {
                assertTrue("$locale $text", bubble.measureText(text) * 0.7f <= 202.4f - 28)
            }
            val body = canvas(locale).hand(LETTER_BODY, Color.BLACK)
            val off = messages.getJSONObject("widget").getString("newsOff").replace("{name}", messages.getJSONObject("character").getString("fumi"))
            for (text in messages.getJSONObject("news").getJSONObject("items").values() + off) {
                assertTrue("$locale $text", wrapWords(text, LETTER_BODY_WIDTH, body::measureText).size <= LETTER_BODY_LINES)
            }
        }
    }

    @Test
    fun AC2_모서리를_깎으면_네_귀퉁이만_투명하다() {
        val bitmap = painter.draw(moment(WidgetKind.FUMI), 364f, 170f, corner = 16f, density = 2f)
        val (right, bottom) = bitmap.width - 1 to bitmap.height - 1
        for ((x, y) in listOf(0 to 0, right to 0, 0 to bottom, right to bottom)) assertEquals(0, Color.alpha(bitmap.getPixel(x, y)))
        for ((x, y) in listOf(right / 2 to 0, right / 2 to bottom, right to bottom / 2, 12 to 12)) assertEquals(255, Color.alpha(bitmap.getPixel(x, y)))
    }
}
