package com.fumineko.app.widget

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.filter
import java.time.Instant
import java.time.ZonedDateTime
import java.time.temporal.ChronoUnit

/** 시안의 세 크기. 이 좌표로 그리고 실제 위젯 크기에 맞춰 줄이거나 늘린다 */
enum class WidgetShape(val width: Float, val height: Float) { SMALL(170f, 170f), MEDIUM(364f, 170f), LARGE(364f, 382f) }

/** 위젯 넷. regularOnly는 단골만 쓰는가, hourly는 정시마다 바뀌는가다 */
enum class WidgetKind(val regularOnly: Boolean, val hourly: Boolean, private val url: String) {
    FUMI(regularOnly = false, hourly = false, "fumineko://today"),
    CALENDAR(regularOnly = true, hourly = false, "fumineko://report"),
    LETTER(regularOnly = true, hourly = false, "fumineko://today"),
    YARD(regularOnly = true, hourly = true, "fumineko://yard");

    /** 사람이 정한 크기에 맞는 시안. 안드로이드는 휴대폰마다 칸 크기가 달라 칸 수가 아니라 비율로 고른다 */
    fun shape(width: Float, height: Float): WidgetShape = when {
        this == LETTER || width >= height * WIDE -> WidgetShape.MEDIUM
        this == FUMI -> WidgetShape.SMALL
        else -> WidgetShape.LARGE
    }

    /** 누르면 여는 앱 화면. 웹의 `platform/widgetLink`가 받는 주소다. 잠긴 위젯은 단골 혜택이 있는 후미 탭을 연다 */
    fun link(locked: Boolean): String = if (locked) YARD.url else url

    private companion object {
        /** 가로가 세로의 이만큼이면 중간 시안이다. 시안이 위젯을 가장 많이 채우는 값에 가깝고, 흔한 휴대폰에서 네 칸 두 줄은 넘고 네 칸 세 줄과 세 칸 두 줄은 넘지 않는다 */
        const val WIDE = 1.4f
    }
}

/**
 * 단골 위젯을 잠그는가(ADR 0024). 앱이 단골이 아니라고 적었으면 잠근다. 계정 기록으로 열린 단골은 앱이 적은 시각부터 잠근다.
 * Play 구매로 열린 단골은 기기의 구매를 다시 묻는다(playOwns). 묻지 못했으면(null) 앱이 적은 시각을 따른다
 */
suspend fun isLocked(dangol: WidgetSnapshot.Dangol, now: Instant, playOwns: suspend () -> Boolean?): Boolean {
    if (!dangol.regular) return true
    val ended = dangol.until != null && now >= dangol.until
    if (dangol.byAccount) return ended
    return playOwns()?.not() ?: ended
}

/** 다음에 다시 그릴 때. 마당이 놓여 있으면 다음 정시, 아니면 다음 로컬 자정이고, 단골이 그 전에 끝나면 그 시각이다 */
fun nextRedraw(now: ZonedDateTime, hourly: Boolean, until: Instant?): Instant {
    val turn = if (hourly) now.truncatedTo(ChronoUnit.HOURS).plusHours(1) else now.toLocalDate().plusDays(1).atStartOfDay(now.zone)
    val ends = until?.takeIf { it > now.toInstant() }
    return if (ends != null && ends < turn.toInstant()) ends else turn.toInstant()
}

/** 줄 맨 앞에 오지 않는 글자. 앞의 다른 글자부터 함께 다음 줄로 넘긴다 */
private const val NEVER_FIRST = "、。，．！？!?,.」』）)ーっゃゅょッャュョ…"

/**
 * 글을 낱말 단위로 나눠 줄마다 싣는다. 안드로이드의 기본 줄바꿈은 한글을 낱말 가운데에서 끊는다.
 * 한 줄보다 긴 낱말과 띄어 쓰지 않는 일본어는 글자에서 끊는다
 */
fun wrapWords(text: String, maxWidth: Float, measure: (String) -> Float): List<String> {
    val lines = mutableListOf<String>()
    for (paragraph in text.split("\n")) {
        var line = ""
        for (word in paragraph.split(" ")) {
            val joined = if (line.isEmpty()) word else "$line $word"
            if (measure(joined) <= maxWidth) {
                line = joined
                continue
            }
            if (line.isNotEmpty()) lines += line
            line = ""
            for (letter in word) {
                if (line.isNotEmpty() && measure(line + letter) > maxWidth) {
                    var keep = line.length
                    if (letter in NEVER_FIRST) do keep-- while (keep > 0 && line[keep] in NEVER_FIRST)
                    // 줄 전체가 그런 글자면 넘길 곳이 없으니 그대로 끊는다
                    if (keep == 0) keep = line.length
                    lines += line.take(keep)
                    line = line.drop(keep)
                }
                line += letter
            }
        }
        lines += line
    }
    return lines
}

/** 그릴 때 본 신호(seen) 뒤에 온 신호. 그리는 사이에 온 것도 놓치지 않게 개수가 아니라 값으로 거른다 */
fun turnsAfter(seen: Int, turns: Flow<Int>): Flow<Int> = turns.filter { it != seen }
