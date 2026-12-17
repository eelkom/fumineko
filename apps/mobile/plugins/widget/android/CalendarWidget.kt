package com.fumineko.app.widget

import com.fumineko.app.generated.FuminekoColor
import com.fumineko.app.generated.WidgetStamp

private const val COLUMN = 332f / 7

/** 감정 달력 중간. 오늘로 끝나는 7일이고 오른쪽 위에 후미를 둔다 */
fun WidgetCanvas.calendarWeek(week: WidgetDay.Week) {
    header(week.title, week.subtitle, titleY = 13f, subtitleY = 36f)
    image("face-base", 292f, 16f, 56f, 40.9f)
    week.days.forEachIndexed { index, cell ->
        val x = 16 + index * COLUMN
        text(cell.weekday, system(11f, if (cell.today) 700 else 400, FuminekoColor.inkWarm), x, 68f, COLUMN, height = 13f, align = Align.CENTER)
        dayNumber(cell, 17f, x, 84f, 21f)
        if (cell.today) todayBar(x + (COLUMN - 20.6f) / 2, 107.1f, 20.6f)
        stamp(cell.stamp, x + (COLUMN - 30) / 2, 116f, 30f, 36f)
    }
}

/** 감정 달력 큰 것. 이번 달을 일요일 시작 격자로 보이고, 요일 줄 위 담장 너머로 후미가 오늘 요일 열에서 내다본다 */
fun WidgetCanvas.calendarMonth(month: WidgetDay.Month) {
    // 시안은 다섯 줄 간격 49.28이다. 여섯 줄인 달은 아래에 닿지 않게 줄 간격과 우표를 줄인다
    val rows = (month.leadingBlanks + month.days.size + 6) / 7
    val rowHeight = minOf(49.28f, (WidgetShape.LARGE.height - 126.88f - 4) / rows)
    val stampHeight = minOf(30f, rowHeight - 18.5f)
    val stampWidth = stampHeight * 25 / 30
    val today = month.days.indexOfFirst { it.today }
    val todayColumn = if (today < 0) 0 else (month.leadingBlanks + today) % 7

    header(month.title, month.subtitle, titleY = 9f, subtitleY = 29f)
    peek(centerX = 16 + (todayColumn + 0.5f) * COLUMN, y = 68f, width = 58.5f, wallX = 16f, wallWidth = 332f, wallLine = 1.56f)
    month.weekdays.forEachIndexed { index, weekday ->
        text(weekday, system(10f, if (index == todayColumn) 700 else 400, FuminekoColor.inkWarm), 16 + index * COLUMN, 112f, COLUMN, height = 12f, align = Align.CENTER)
    }
    month.days.forEachIndexed { index, cell ->
        val slot = month.leadingBlanks + index
        val x = 16 + slot % 7 * COLUMN
        val y = 126.88f + slot / 7 * rowHeight
        dayNumber(cell, 10f, x, y, 12f)
        if (cell.today) todayBar(x + (COLUMN - 16) / 2, y + 12.3f, 16f)
        stamp(cell.stamp, x + (COLUMN - stampWidth) / 2, y + 16.72f, stampWidth, stampHeight)
    }
}

private fun WidgetCanvas.header(title: String, subtitle: String, titleY: Float, subtitleY: Float) {
    text(title, system(15f, 700, FuminekoColor.ink), 16f, titleY, 260f)
    text(subtitle, system(12f, 400, FuminekoColor.inkWarm), 16f, subtitleY, 260f)
}

/** 오지 않은 날(빈 우표 틀)의 날짜는 흐리고 오늘은 굵다 */
private fun WidgetCanvas.dayNumber(cell: WidgetDay.Cell, size: Float, x: Float, y: Float, height: Float) {
    val color = if (cell.stamp == WidgetStamp.frame && !cell.today) FuminekoColor.ink3 else FuminekoColor.ink
    text(cell.day.toString(), system(size, if (cell.today) 700 else 500, color), x, y, COLUMN, height = height, align = Align.CENTER)
}
