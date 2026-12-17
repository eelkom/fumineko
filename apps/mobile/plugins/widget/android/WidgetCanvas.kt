package com.fumineko.app.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import com.fumineko.app.generated.FuminekoColor
import com.fumineko.app.generated.WidgetStamp
import java.util.Locale

enum class Align { START, CENTER }

/** 손글씨 크기. 일본어 손글씨는 글자가 넓고 줄이 높아 크기를 따로 준다 */
data class HandSize(val base: Float, val japanese: Float)

/** iOS 위젯과 함께 쓰는 그림과 손글씨. 앱 묶음의 자산으로 들어 있다(build.gradle) */
class WidgetArt(private val context: Context) {
    private val images = HashMap<String, Bitmap>()
    private val fonts = HashMap<String, Typeface>()

    fun image(name: String): Bitmap = images.getOrPut(name) {
        context.assets.open("$name.imageset/$name.png").use { requireNotNull(BitmapFactory.decodeStream(it)) { name } }
    }

    /** 한국어와 영어는 개구 굵게, 일본어는 하치마루 팝이다. 글꼴에 없는 글자는 시스템 글꼴로 보인다 */
    fun hand(locale: String): Typeface = (if (locale == "ja") "HachiMaruPop-Regular" else "Gaegu-Bold").let { file ->
        fonts.getOrPut(file) { Typeface.createFromAsset(context.assets, "$file.ttf") }
    }
}

/** 시안 좌표(왼쪽 위 기준)로 그리는 붓. canvas에는 실제 위젯 크기로 맞추는 배율이 이미 걸려 있다 */
class WidgetCanvas(val canvas: Canvas, val art: WidgetArt, val locale: String) {
    private val images = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    fun image(name: String, x: Float, y: Float, width: Float, height: Float) =
        canvas.drawBitmap(art.image(name), null, RectF(x, y, x + width, y + height), images)

    fun image(name: String, box: RectF) = canvas.drawBitmap(art.image(name), null, box, images)

    fun fill(color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }

    fun stroke(color: Int, width: Float, round: Boolean = false) = fill(color).apply {
        style = Paint.Style.STROKE
        strokeWidth = width
        if (round) {
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
    }

    /** 시스템 글꼴 붓. weight는 400, 500, 700만 쓴다 */
    fun system(size: Float, weight: Int, color: Int, spacing: Float = 0f) = fill(color).apply {
        isSubpixelText = true
        textSize = size
        textLocale = Locale.forLanguageTag(locale)
        letterSpacing = spacing / size
        typeface = when {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> Typeface.create(Typeface.DEFAULT, weight, false)
            weight >= 700 -> Typeface.DEFAULT_BOLD
            weight == 500 -> Typeface.create("sans-serif-medium", Typeface.NORMAL)
            else -> Typeface.DEFAULT
        }
    }

    fun hand(size: HandSize, color: Int) = fill(color).apply {
        isSubpixelText = true
        textLocale = Locale.forLanguageTag(locale)
        typeface = art.hand(locale)
        textSize = if (locale == "ja") size.japanese else size.base
    }

    /**
     * 한 줄 글. 폭을 넘으면 minScale까지 글자를 줄이고, 그래도 넘으면 말줄임한다. height를 주면 그 안에서 세로로 가운데에 둔다.
     * 시스템 글꼴은 iOS와 같은 줄 높이(위 0.952, 아래 0.241)로 자리를 잡아 시안 좌표를 그대로 쓴다
     */
    fun text(text: String, paint: Paint, x: Float, y: Float, width: Float, height: Float? = null, align: Align = Align.START, minScale: Float = 1f) {
        val full = paint.measureText(text)
        if (full > width) paint.textSize *= maxOf(minScale, width / full)
        val shown = ellipsized(text, paint, width)
        val (ascent, line) = lineOf(paint)
        val top = if (height == null) y else y + (height - line) / 2
        val left = if (align == Align.CENTER) x + (width - paint.measureText(shown)) / 2 else x
        draw(shown, paint, left, top + ascent)
    }

    /** 여러 줄 글. maxLines를 넘으면 마지막 줄에서 말줄임한다 */
    fun lines(text: String, paint: Paint, x: Float, y: Float, width: Float, maxLines: Int, gap: Float = 0f) {
        val all = wrapWords(text, width, paint::measureText)
        val (ascent, line) = lineOf(paint)
        all.take(maxLines).forEachIndexed { index, row ->
            val cut = index == maxLines - 1 && all.size > maxLines
            draw(if (cut) ellipsized("$row…", paint, width) else row, paint, x, y + index * (line + gap) + ascent)
        }
    }

    private fun lineOf(paint: Paint): Pair<Float, Float> {
        if (paint.typeface != art.hand(locale)) return paint.textSize * 0.952f to paint.textSize * 1.193f
        val metrics = paint.fontMetrics
        return -metrics.ascent to metrics.descent - metrics.ascent
    }

    private fun ellipsized(text: String, paint: Paint, width: Float): String {
        // 폭에 맞춰 줄인 글자를 다시 재면 조금 넘을 수 있다. 눈에 보이지 않는 반 점까지는 자르지 않는다
        if (paint.measureText(text) <= width + 0.5f) return text
        var kept = text.trimEnd('…')
        while (kept.isNotEmpty() && paint.measureText("$kept…") > width) kept = kept.dropLast(1)
        return "$kept…"
    }

    private fun draw(text: String, paint: Paint, x: Float, baseline: Float) {
        canvas.drawText(text, x, baseline, paint)
        // 하치마루 팝은 굵기가 하나라 앱처럼 굵게 보이도록 살짝 옆에 한 번 더 그린다
        if (locale == "ja" && paint.typeface == art.hand(locale)) canvas.drawText(text, x + 0.5f, baseline, paint)
    }

    /** 우표 한 장. 기분 우표와 달 우표 그림은 톱니가 좌우로 칸보다 조금(폭의 1/15씩) 나와 있어 칸 가운데에 넓게 둔다 */
    fun stamp(stamp: WidgetStamp, x: Float, y: Float, width: Float, height: Float) {
        if (stamp == WidgetStamp.blank) return
        val wide = if (stamp == WidgetStamp.frame) width else width * 68 / 60
        image("stamp-${stamp.name}", x + (width - wide) / 2, y, wide, height)
    }

    /** 오늘 날짜 아래 짧은 갈색 막대. 끝이 둥글고 3도 기운다(왼쪽이 낮다) */
    fun todayBar(x: Float, y: Float, width: Float) {
        canvas.save()
        canvas.rotate(-3f, x + width / 2, y + BAR / 2)
        canvas.drawRoundRect(x, y, x + width, y + BAR, BAR / 2, BAR / 2, fill(FuminekoColor.brown))
        canvas.restore()
    }

    /** 담장 선과 그 너머로 머리와 앞발을 내민 후미. 그림(틀 80×57.4) 높이의 48/57.4 자리를 담장 선이 지나고 앞발이 선을 덮는다 */
    fun peek(centerX: Float, y: Float, width: Float, wallX: Float, wallWidth: Float, wallLine: Float) {
        val height = width * 57.4f / 80
        val wallY = y + height * 48 / 57.4f
        // 가운데가 아주 살짝 솟은 손 선이다
        val wall = Path().apply {
            moveTo(wallX, wallY)
            cubicTo(wallX + wallWidth * 0.3f, wallY - 0.6f, wallX + wallWidth * 0.62f, wallY - 0.6f, wallX + wallWidth, wallY + 0.3f)
        }
        canvas.drawPath(wall, stroke(FuminekoColor.brown, wallLine, round = true))
        image("peek", centerX - width / 2, y, width, height)
    }

    /** 점선 사각 테두리. 선의 가운데가 box 위를 지난다 */
    fun dashed(box: RectF, color: Int, width: Float) =
        canvas.drawRect(box, stroke(color, width).apply { pathEffect = DashPathEffect(floatArrayOf(width, width), 0f) })

    private companion object {
        const val BAR = 2.8f
    }
}
