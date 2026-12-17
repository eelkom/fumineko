package com.fumineko.app.widget

import android.content.Context
import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import com.fumineko.app.R
import com.fumineko.app.generated.FuminekoColor
import kotlin.math.sqrt

/** 그림 한 장의 가장 큰 점 수. 시스템은 위젯 하나의 그림을 모두 더해 화면 1.5배까지만 받고, 가로와 세로 화면용 두 장을 함께 넘긴다 */
private const val MAX_PIXELS = 1_500_000f

/**
 * 위젯 한 장을 그린다. Glance는 겹쳐 놓기와 앱 글꼴을 지원하지 않아 iOS 위젯과 같은 시안 좌표로 그림 한 장을 만든다.
 * 시안을 같은 비율로 줄이거나 늘리고 남는 자리는 종이색이다
 */
class WidgetPainter(private val context: Context) {
    private val art = WidgetArt(context)

    /** width, height, corner는 dp다. corner가 있으면 네 모서리를 투명하게 깎는다 */
    fun draw(moment: WidgetMoment, width: Float, height: Float, corner: Float = 0f, density: Float = context.resources.displayMetrics.density): Bitmap {
        val pixels = width * density * height * density
        val perDp = if (pixels > MAX_PIXELS) density * sqrt(MAX_PIXELS / pixels) else density
        val bitmap = Bitmap.createBitmap(maxOf(1, (width * perDp).toInt()), maxOf(1, (height * perDp).toInt()), Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(FuminekoColor.bg)
        canvas.scale(perDp, perDp)
        val shape = moment.kind.shape(width, height)
        val scale = minOf(width / shape.width, height / shape.height)
        // 후미는 늘 위젯 왼쪽 끝에서 나온다. 나머지는 가운데다
        val x = if (moment.kind == WidgetKind.FUMI || moment.snapshot == null) 0f else (width - shape.width * scale) / 2
        val y = (height - shape.height * scale) / 2

        fun inDesign(draw: () -> Unit) {
            canvas.save()
            canvas.translate(x, y)
            canvas.scale(scale, scale)
            draw()
            canvas.restore()
        }

        val lock = moment.snapshot?.lock?.takeIf { moment.locked }
        // 잠긴 위젯은 자기 기록이 비치지 않게 언제나 앱 언어의 예시를 덮는다
        val shown = if (lock == null) moment else WidgetMoment.sample(moment.kind, sampleFor(moment.snapshot.locale), moment.now)
        inDesign { content(WidgetCanvas(canvas, art, shown.snapshot?.locale ?: deviceLocale(context.resources)), shown, shape) }
        if (lock != null) {
            canvas.drawRect(0f, 0f, width, height, Paint().apply { color = FuminekoColor.scrim })
            inDesign { WidgetCanvas(canvas, art, moment.snapshot.locale).lockLabel(lock, shape) }
        }
        if (corner > 0) {
            val outside = Path().apply {
                addRoundRect(0f, 0f, width, height, corner, corner, Path.Direction.CW)
                fillType = Path.FillType.INVERSE_WINDING
            }
            canvas.drawPath(outside, Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR) })
        }
        return bitmap
    }

    fun sampleFor(locale: String): WidgetSnapshot =
        requireNotNull(WidgetSnapshot.decode(context.assets.open("widget-sample.$locale.json").bufferedReader().use { it.readText() }))

    private fun content(to: WidgetCanvas, moment: WidgetMoment, shape: WidgetShape) {
        val snapshot = moment.snapshot ?: return to.empty(context.getString(R.string.widget_empty), shape)
        val day = snapshot.day(moment.now.toLocalDate())
        val large = shape == WidgetShape.LARGE
        when (moment.kind) {
            WidgetKind.FUMI -> if (shape == WidgetShape.SMALL) to.fumiSmall(day.fumi) else to.fumiMedium(day.fumi)
            WidgetKind.CALENDAR -> if (large) to.calendarMonth(day.month) else to.calendarWeek(day.week)
            WidgetKind.LETTER -> to.letter(day.letter)
            WidgetKind.YARD -> if (large) to.yardLarge(snapshot, day.yard, moment.now.hour) else to.yardMedium(snapshot, day.yard, moment.now.hour)
        }
    }
}

/** 위젯 자료가 없을 때 쓰는 기기(또는 앱별 설정)의 언어. 세 언어가 아니면 영어다 */
fun deviceLocale(resources: Resources): String = resources.configuration.locales[0].language.takeIf { it == "ko" || it == "ja" } ?: "en"

/** 잠긴 위젯 가운데의 종이 딱지. 자물쇠와 단골 전용, 눌러서 단골 혜택을 보라는 한 줄이다 */
private fun WidgetCanvas.lockLabel(lock: WidgetSnapshot.Lock, shape: WidgetShape) {
    val title = system(16f, 700, FuminekoColor.ink)
    val action = system(12f, 500, FuminekoColor.brown)
    val titleWidth = LOCK_WIDTH + 6 + title.measureText(lock.body)
    val width = maxOf(156f, maxOf(titleWidth, action.measureText(lock.action)) + 40)
    val left = (shape.width - width) / 2
    val top = (shape.height - LABEL_HEIGHT) / 2
    canvas.drawRect(left, top, left + width, top + LABEL_HEIGHT, fill(FuminekoColor.bg))
    val titleX = (shape.width - titleWidth) / 2
    padlock(titleX, top + 11.5f)
    text(lock.body, title, titleX + LOCK_WIDTH + 6, top + 9.8f, shape.width)
    text(lock.action, action, left, top + 33.9f, width, align = Align.CENTER)
}

private const val LABEL_HEIGHT = 58f
private const val LOCK_WIDTH = 11f

/** 채운 자물쇠(폭 11, 높이 15) */
private fun WidgetCanvas.padlock(x: Float, y: Float) {
    canvas.drawRoundRect(x, y + 6.5f, x + LOCK_WIDTH, y + 15, 1.8f, 1.8f, fill(FuminekoColor.ink))
    val shackle = Path().apply {
        moveTo(x + 2.6f, y + 7)
        lineTo(x + 2.6f, y + 3.9f)
        arcTo(x + 2.6f, y + 1f, x + 8.4f, y + 6.8f, 180f, 180f, false)
        lineTo(x + 8.4f, y + 7)
    }
    canvas.drawPath(shackle, stroke(FuminekoColor.ink, 1.7f))
}
