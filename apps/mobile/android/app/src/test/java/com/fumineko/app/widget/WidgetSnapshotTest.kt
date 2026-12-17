package com.fumineko.app.widget

import com.fumineko.app.generated.WidgetPattern
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** iOS 위젯 시험과 같은 2주 치 예시(`packages/contracts/test/fixtures`)를 읽는다. 11월 25일부터 12월 8일까지다 */
class WidgetSnapshotTest {
    private val json = checkNotNull(javaClass.getResource("/widget-snapshot.json")).readText()
    private val snapshot = checkNotNull(WidgetSnapshot.decode(json))
    private val zone = ZoneId.of("Asia/Seoul")

    private fun moment(kind: WidgetKind, snapshot: WidgetSnapshot? = this.snapshot, locked: Boolean = false) =
        WidgetMoment(kind, snapshot, LocalDate.of(2026, 12, 8).atTime(18, 30).atZone(zone), locked)

    @Test
    fun `AC-5 그날의 자료를 고르고 앞이면 첫날, 지났으면 마지막 날에 머문다`() {
        assertEquals(14, snapshot.days.size)
        assertEquals("11월의 후미", snapshot.day(LocalDate.of(2026, 11, 30)).month.title)
        assertEquals("12월의 후미", snapshot.day(LocalDate.of(2026, 12, 1)).month.title)
        assertEquals(LocalDate.of(2026, 11, 25), snapshot.day(LocalDate.of(2026, 1, 1)).date)
        assertEquals(LocalDate.of(2026, 12, 8), snapshot.day(LocalDate.of(2027, 1, 1)).date)
    }

    @Test
    fun `AC-5 마당은 그 시보다 늦게 시작하는 칸을 고르지 않는다`() {
        val yard = snapshot.days.last().yard
        for (hour in 0..23) {
            val slot = yard.slot(hour)
            assertTrue(slot.from <= hour)
            assertTrue(yard.slots.none { it.from in (slot.from + 1)..hour })
        }
    }

    @Test
    fun `AC-9 깨졌거나 모르는 버전이거나 날이 없으면 자료 없음이다`() {
        assertNull(WidgetSnapshot.decode("{"))
        assertNull(WidgetSnapshot.decode(json.replaceFirst("\"version\":3", "\"version\":2")))
        assertNull(WidgetSnapshot.decode(json.replaceFirst("\"version\":3", "\"version\":4")))
        assertNull(WidgetSnapshot.decode(json.substringBefore("\"days\":") + "\"days\":[]}"))
    }

    @Test
    fun `AC-2 모르는 허리 무늬는 집중 우표로 그린다`() {
        val first = Regex("\"band\":\\[\"(\\w+)\"").find(json)!!.groupValues[1]
        val newer = WidgetSnapshot.decode(json.replaceFirst("\"band\":[\"$first\"", "\"band\":[\"comet\""))
        assertEquals(WidgetPattern.focus, newer!!.days.first { it.fumi.band.isNotEmpty() }.fumi.band.first())
    }

    @Test
    fun `AC-7 무엇으로 열렸는지와 끝나는 시각을 읽고, 출처가 없으면 스토어 구매로 본다`() {
        fun dangol(value: String) = WidgetSnapshot.decode(json.replaceFirst(Regex("\"dangol\":\\{[^}]*\\}"), "\"dangol\":$value"))!!.dangol
        val until = "2026-12-20T09:30:00.000Z"
        assertEquals(WidgetSnapshot.Dangol(true, Instant.parse(until), byAccount = true), dangol("""{"regular":true,"source":"account","until":"$until"}"""))
        assertEquals(WidgetSnapshot.Dangol(true, null, byAccount = false), dangol("""{"regular":true,"source":"store","until":null}"""))
        assertEquals(WidgetSnapshot.Dangol(true, null, byAccount = false), dangol("""{"regular":true,"until":null}"""))
    }

    @Test
    fun `AC-10 위젯마다 안의 글을 읽는다`() {
        assertEquals("만난 지 19일, 오늘 봉투를 기다려요", moment(WidgetKind.FUMI).describe(WidgetShape.SMALL, "빈"))
        assertEquals("만난 지 19일, 오늘 봉투를 기다려요, 천천히 해. 여기 있을게.", moment(WidgetKind.FUMI).describe(WidgetShape.MEDIUM, "빈"))
        assertEquals("이번 주, 7일 중 0일 보냈어요", moment(WidgetKind.CALENDAR).describe(WidgetShape.MEDIUM, "빈"))
        assertEquals("12월의 후미, 아직 맡긴 편지가 없어요.", moment(WidgetKind.CALENDAR).describe(WidgetShape.LARGE, "빈"))
        assertEquals("담장 위에서 낮잠을 잤어. 햇볕이 꼭 이불 같더라. 후미가", moment(WidgetKind.LETTER).describe(WidgetShape.MEDIUM, "빈"))
        assertEquals("소바가 놀러 왔어요, 만난 지 19일, 저녁 6시", moment(WidgetKind.YARD).describe(WidgetShape.MEDIUM, "빈"))
        assertEquals("소바가 놀러 왔어요, 후미와 만난 지 19일", moment(WidgetKind.YARD).describe(WidgetShape.LARGE, "빈"))
    }

    @Test
    fun `AC-9 AC-10 잠긴 위젯은 이름과 두 줄을, 자료가 없으면 앱을 열라는 한 줄을 읽는다`() {
        assertEquals("감정 달력, 단골 전용, 눌러서 단골 혜택 보기", moment(WidgetKind.CALENDAR, locked = true).describe(WidgetShape.LARGE, "빈"))
        assertEquals("후미의 편지, 단골 전용, 눌러서 단골 혜택 보기", moment(WidgetKind.LETTER, locked = true).describe(WidgetShape.MEDIUM, "빈"))
        assertEquals("후미네 마당, 단골 전용, 눌러서 단골 혜택 보기", moment(WidgetKind.YARD, locked = true).describe(WidgetShape.MEDIUM, "빈"))
        assertEquals("빈", moment(WidgetKind.YARD, snapshot = null).describe(WidgetShape.MEDIUM, "빈"))
    }

    @Test
    fun `AC-1 예시는 첫날 저녁 6시이고 잠기지 않는다`() {
        val sample = WidgetMoment.sample(WidgetKind.YARD, snapshot, moment(WidgetKind.YARD).now)
        assertEquals(18, sample.now.hour)
        assertEquals(snapshot.days.first(), sample.day)
        assertNotNull(sample.snapshot)
        assertTrue(!sample.locked)
    }
}
