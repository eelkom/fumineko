package com.fumineko.app.widget

import android.graphics.Color
import android.graphics.Path
import android.graphics.RectF
import com.fumineko.app.generated.FuminekoColor
import com.fumineko.app.generated.WidgetPattern
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * 중간 후미 허리에 붙는 마디 우표 한 칸. 웹 `entities/pet/art.tsx`의 `LinkStamp`, iOS 위젯의 `BandStamp`와 같은 그림이다.
 * 무늬는 40×26 틀 좌표로 그려 우표 폭의 112%로 가운데에 얹고, 자리 밖으로 살짝 넘칠 수 있다
 */
fun WidgetCanvas.bandStamp(pattern: WidgetPattern, x: Float, y: Float, width: Float, height: Float) {
    if (!pattern.epic) {
        canvas.drawRect(x, y, x + width, y + height, fill(groundOf(pattern)))
        val dash = width * 2 / 35
        dashed(RectF(x + dash / 2, y + dash / 2, x + width - dash / 2, y + height - dash / 2), FuminekoColor.stampMark, dash)
    }
    val scale = width * 1.12f / 40
    canvas.save()
    canvas.translate(x + width / 2 - 20 * scale, y + height / 2 - 13 * scale)
    canvas.scale(scale, scale)
    mark(pattern)
    canvas.restore()
}

private fun groundOf(pattern: WidgetPattern): Int = when (pattern.mood) {
    1 -> FuminekoColor.mood1
    2 -> FuminekoColor.mood2
    3 -> FuminekoColor.mood3
    4 -> FuminekoColor.mood4
    5 -> FuminekoColor.mood5
    else -> if (pattern == WidgetPattern.gift) FuminekoColor.gift else FuminekoColor.focus
}

private fun WidgetCanvas.mark(pattern: WidgetPattern) {
    val white = fill(Color.WHITE)
    val line = stroke(Color.WHITE, 2f, round = true)
    when (pattern) {
        WidgetPattern.wave -> canvas.drawPath(
            path {
                for (y in listOf(10.5f, 16.2f)) {
                    moveTo(10f, y)
                    repeat(3) { i ->
                        val bend = if (i % 2 == 0) -1.87f else 1.87f
                        rCubicTo(2.2f, bend, 4.4f, bend, 6.6f, 0f)
                    }
                }
            },
            line,
        )
        WidgetPattern.dots -> for ((x, y) in listOf(13.5f to 9.8f, 26.5f to 9.8f, 20f to 17f)) canvas.drawCircle(x, y, 2.5f, white)
        WidgetPattern.stripe -> for (y in listOf(8.4f, 14.6f)) canvas.drawRoundRect(10f, y, 30f, y + 3.2f, 1.6f, 1.6f, white)
        WidgetPattern.knit -> canvas.drawPath(
            path {
                for (y in listOf(9.2f, 15.2f)) {
                    moveTo(10.5f, y)
                    for (i in 1..6) lineTo(10.5f + i * 3.1f, y + if (i % 2 == 1) 3.1f else 0f)
                }
            },
            line,
        )
        WidgetPattern.hearts -> for (cx in listOf(14.5f, 25.5f)) canvas.drawPath(
            path {
                moveTo(cx, 10.2f)
                cubicTo(cx - 1.8f, 7.5f, cx - 5.4f, 9.3f, cx - 3.6f, 12f)
                lineTo(cx, 15.6f)
                lineTo(cx + 3.6f, 12f)
                cubicTo(cx + 5.4f, 9.3f, cx + 1.8f, 7.5f, cx, 10.2f)
                close()
            },
            white,
        )
        WidgetPattern.ribbon -> {
            canvas.drawPath(
                path {
                    moveTo(20f, 12.6f)
                    cubicTo(17.6f, 8.6f, 12.6f, 8.2f, 12.8f, 11.6f)
                    cubicTo(13f, 14.6f, 17.4f, 14.4f, 20f, 12.6f)
                    cubicTo(22.4f, 8.6f, 27.4f, 8.2f, 27.2f, 11.6f)
                    cubicTo(27f, 14.6f, 22.6f, 14.4f, 20f, 12.6f)
                    moveTo(19f, 13.6f)
                    lineTo(16.4f, 18.6f)
                    moveTo(21f, 13.6f)
                    lineTo(23.6f, 18.6f)
                },
                stroke(Color.WHITE, 1.9f, round = true),
            )
            canvas.drawCircle(20f, 12.6f, 1.6f, white)
        }
        WidgetPattern.galaxy -> {
            canvas.drawRoundRect(3f, 3f, 37f, 23f, 6f, 6f, fill(Color.rgb(46, 58, 110)))
            canvas.drawPath(star(14f, 11f, 4f), fill(Color.rgb(255, 229, 138)))
            for ((x, y, r) in listOf(Triple(27f, 17f, 1.3f), Triple(31f, 8f, 1f), Triple(9f, 19f, 1f))) canvas.drawCircle(x, y, r, white)
        }
        WidgetPattern.rainbow -> listOf(FuminekoColor.mood5, FuminekoColor.mood4, FuminekoColor.mood3, FuminekoColor.mood2).forEachIndexed { i, color ->
            canvas.drawRect(3f, 4 + i * 4.6f, 37f, 8 + i * 4.6f, fill(color))
        }
        WidgetPattern.gold -> {
            canvas.drawRoundRect(3f, 3f, 37f, 23f, 6f, 6f, fill(Color.rgb(245, 200, 66)))
            canvas.drawPath(star(20f, 13f, 6f), fill(Color.rgb(255, 243, 196)))
        }
        WidgetPattern.zigzag -> canvas.drawPath(
            path {
                moveTo(6f, 15f)
                for (i in 1..6) lineTo(6 + i * 4.67f, if (i % 2 == 1) 11f else 15f)
            },
            line,
        )
    }
}

private fun path(build: Path.() -> Unit) = Path().apply(build)

private fun star(cx: Float, cy: Float, radius: Float) = path {
    for (k in 0 until 10) {
        val angle = -PI / 2 + k * PI / 5
        val r = if (k % 2 == 1) radius * 0.45f else radius
        val x = cx + r * cos(angle).toFloat()
        val y = cy + r * sin(angle).toFloat()
        if (k == 0) moveTo(x, y) else lineTo(x, y)
    }
    close()
}
