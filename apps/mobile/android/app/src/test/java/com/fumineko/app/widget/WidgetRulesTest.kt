package com.fumineko.app.widget

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime

class WidgetRulesTest {
    private val seoul = ZoneId.of("Asia/Seoul")
    private val now = Instant.parse("2026-12-08T09:30:00Z")

    private fun locked(dangol: WidgetSnapshot.Dangol, playOwns: suspend () -> Boolean?) = runBlocking { isLocked(dangol, now, playOwns) }

    private fun dangol(until: Instant? = null, byAccount: Boolean = false) = WidgetSnapshot.Dangol(regular = true, until, byAccount)

    @Test
    fun `AC-3 후미는 가로가 세로의 1점4배부터 중간이고 아니면 작은 것이다`() {
        assertEquals(WidgetShape.MEDIUM, WidgetKind.FUMI.shape(281f, 200f))
        assertEquals(WidgetShape.SMALL, WidgetKind.FUMI.shape(279f, 200f))
    }

    @Test
    fun `AC-3 달력과 마당은 좁으면 큰 것이고 편지는 늘 중간이다`() {
        for (kind in listOf(WidgetKind.CALENDAR, WidgetKind.YARD)) {
            assertEquals(WidgetShape.MEDIUM, kind.shape(281f, 200f))
            assertEquals(WidgetShape.LARGE, kind.shape(279f, 200f))
        }
        assertEquals(WidgetShape.MEDIUM, WidgetKind.LETTER.shape(200f, 300f))
    }

    @Test
    fun `AC-7 앱이 단골이 아니라고 적었으면 Play를 묻지 않고 잠근다`() {
        assertTrue(locked(WidgetSnapshot.Dangol(regular = false, until = null, byAccount = false)) { error("물으면 안 된다") })
    }

    @Test
    fun `AC-7 Play 구매로 열린 단골은 구매가 있으면 열고 없으면 잠근다`() {
        // 앱이 적은 시각이 지났어도 구매가 남아 있으면 갱신된 것이다
        assertFalse(locked(dangol(until = now.minusSeconds(60))) { true })
        assertTrue(locked(dangol(until = now.plusSeconds(60))) { false })
        assertTrue(locked(dangol()) { false })
    }

    @Test
    fun `AC-7 Play에 묻지 못하면 앱이 적은 시각을 따른다`() {
        assertFalse(locked(dangol()) { null })
        assertFalse(locked(dangol(until = now.plusSeconds(1))) { null })
        assertTrue(locked(dangol(until = now)) { null })
    }

    @Test
    fun `AC-7 계정 기록으로 열린 단골은 Play를 보지 않고 적힌 시각부터 잠근다`() {
        assertFalse(locked(dangol(until = now.plusSeconds(1), byAccount = true)) { error("물으면 안 된다") })
        assertTrue(locked(dangol(until = now, byAccount = true)) { error("물으면 안 된다") })
        assertFalse(locked(dangol(byAccount = true)) { error("물으면 안 된다") })
    }

    @Test
    fun `AC-5 마당이 있으면 다음 정시, 없으면 다음 로컬 자정에 다시 그린다`() {
        val evening = ZonedDateTime.of(2026, 12, 8, 18, 20, 5, 0, seoul)
        assertEquals(Instant.parse("2026-12-08T10:00:00Z"), nextRedraw(evening, hourly = true, until = null))
        assertEquals(Instant.parse("2026-12-08T15:00:00Z"), nextRedraw(evening, hourly = false, until = null))
        // 정각에는 그 정각이 아니라 다음 것이다
        assertEquals(Instant.parse("2026-12-08T11:00:00Z"), nextRedraw(evening.withHour(19).withMinute(0).withSecond(0), hourly = true, until = null))
    }

    @Test
    fun `AC-5 자정이 없는 날도 그날의 첫 시각이다`() {
        val before = ZonedDateTime.of(2018, 11, 3, 12, 0, 0, 0, ZoneId.of("America/Sao_Paulo"))
        assertEquals(Instant.parse("2018-11-04T03:00:00Z"), nextRedraw(before, hourly = false, until = null))
    }

    @Test
    fun `AC-7 단골이 그 전에 끝나면 끝나는 시각이고 이미 끝났으면 보지 않는다`() {
        val evening = now.atZone(seoul)
        assertEquals(now.plusSeconds(60), nextRedraw(evening, hourly = true, until = now.plusSeconds(60)))
        assertEquals(Instant.parse("2026-12-08T10:00:00Z"), nextRedraw(evening, hourly = true, until = now.minusSeconds(60)))
    }

    @Test
    fun `AC-8 누르면 후미와 편지는 오늘, 달력은 돌아보기, 마당과 잠긴 위젯은 후미 탭이다`() {
        assertEquals(listOf("fumineko://today", "fumineko://report", "fumineko://today", "fumineko://yard"), WidgetKind.entries.map { it.link(locked = false) })
        assertEquals(setOf("fumineko://yard"), WidgetKind.entries.map { it.link(locked = true) }.toSet())
    }

    private fun wrap(text: String, letters: Int) = wrapWords(text, letters.toFloat()) { it.length.toFloat() }

    @Test
    fun `AC-2 글은 낱말 사이에서 나누고 긴 낱말만 글자에서 끊는다`() {
        assertEquals(listOf("오늘 골목에", "빵 굽는 냄새"), wrap("오늘 골목에 빵 굽는 냄새", 7))
        assertEquals(listOf("가나다", "라마"), wrap("가나다라마", 3))
        assertEquals(listOf("첫 줄", "둘째"), wrap("첫 줄\n둘째", 10))
    }

    @Test
    fun `AC-2 일본어 구두점과 작은 글자는 줄 맨 앞에 오지 않는다`() {
        assertEquals(listOf("ふみだ", "よ。"), wrap("ふみだよ。", 4))
    }

    @Test
    fun `AC-2 줄 앞에 못 오는 일본어 글자가 이어지면 함께 넘긴다`() {
        assertEquals(listOf("ふみ", "ちゃった"), wrap("ふみちゃった", 4))
        assertEquals(listOf("ーーー", "ー"), wrap("ーーーー", 3))
    }

    @Test
    fun `AC-4 위젯을 그리는 사이에 온 신호도 놓치지 않는다`() = runBlocking {
        val turns = MutableStateFlow(3)
        val later = turnsAfter(3, turns)
        turns.value = 4
        assertEquals(4, withTimeoutOrNull(1_000) { later.first() })
    }
}
