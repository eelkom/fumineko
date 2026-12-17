package com.fumineko.app.widget

import java.time.LocalTime
import java.time.ZonedDateTime

/** 위젯 하나를 그리는 순간. snapshot이 없으면 앱을 열어 보라는 빈 상태이고 잠기지 않는다 */
data class WidgetMoment(val kind: WidgetKind, val snapshot: WidgetSnapshot?, val now: ZonedDateTime, val locked: Boolean) {
    val day: WidgetDay? get() = snapshot?.day(now.toLocalDate())

    /** 화면 낭독기가 읽는 글. 그림 한 장이라 시스템이 안의 글을 읽지 못한다 */
    fun describe(shape: WidgetShape, empty: String): String {
        val snapshot = snapshot ?: return empty
        val day = snapshot.day(now.toLocalDate())
        val lock = snapshot.lock
        if (locked) {
            val name = when (kind) {
                WidgetKind.CALENDAR -> lock.calendar
                WidgetKind.LETTER -> lock.letter
                else -> lock.yard
            }
            return "$name, ${lock.body}, ${lock.action}"
        }
        return when (kind) {
            WidgetKind.FUMI -> listOfNotNull(day.fumi.met, day.fumi.status, day.fumi.bubble.takeIf { shape == WidgetShape.MEDIUM }).joinToString()
            WidgetKind.CALENDAR -> if (shape == WidgetShape.LARGE) "${day.month.title}, ${day.month.subtitle}" else "${day.week.title}, ${day.week.subtitle}"
            WidgetKind.LETTER -> "${day.letter.body} ${day.letter.sign}"
            WidgetKind.YARD -> {
                val slot = day.yard.slot(now.hour)
                if (shape == WidgetShape.LARGE) "${slot.oneLine(snapshot.locale)}, ${day.yard.metLong}"
                else "${slot.title.replace("\n", " ")}, ${day.yard.met}, ${snapshot.hours[now.hour]}"
            }
        }
    }

    companion object {
        /** 덮개 아래와 위젯 고르기 화면의 예시. 늘 같은 날 저녁 6시이고 잠기지 않는다 */
        fun sample(kind: WidgetKind, snapshot: WidgetSnapshot, now: ZonedDateTime): WidgetMoment =
            WidgetMoment(kind, snapshot, snapshot.days.first().date.atTime(LocalTime.of(18, 0)).atZone(now.zone), locked = false)
    }
}

/** 큰 위젯은 제목을 한 줄로 싣는다. 일본어는 띄어 쓰지 않아 줄바꿈을 그냥 지운다 */
fun WidgetDay.Slot.oneLine(locale: String): String = title.replace("\n", if (locale == "ja") "" else " ")
