package com.fumineko.app.widget

import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import com.fumineko.app.generated.FuminekoColor
import com.fumineko.app.generated.WidgetFriend
import com.fumineko.app.generated.WidgetHeadWear
import com.fumineko.app.generated.WidgetSky
import com.fumineko.app.generated.WidgetTone

/** 무대 시안 크기와 그림마다 무대 안 자리(왼쪽 위와 크기) */
private const val STAGE_WIDTH = 332f
private const val STAGE_HEIGHT = 329.33f
private val SIGN = box(14f, 147f, 24.2f, 8.7f)
private val FUMI = box(108f, 244.4f, 148.33f, 82.33f)
private val HEAD = box(180f, 248.8f, 66.67f, 35.67f)
private val NIGHTCAP = box(180f, 246.6f, 66.67f, 38f)
private val NECK = box(150.5f, 278.7f, 24.33f, 48.67f)
private val SOBA = box(132.1f, 260.5f, 75.67f, 28f)
private val POTE = box(205.5f, 162f, 89.33f, 44.67f)
private val YUZU = box(187.3f, 167.2f, 97f, 42f)

/** 셋이 다 모인 날 유즈는 포테 왼쪽 뒤로 비켜 작게 앉는다 */
private val YUZU_GATHERED = box(124.9f, 174f, 81.2f, 35.2f)
private val THEME = box(0f, 0f, 332f, 224.67f)

private fun box(x: Float, y: Float, width: Float, height: Float) = RectF(x, y, x + width, y + height)

/** 마당 중간. 왼쪽에 그 시의 무대를 액자로 두고 오른쪽에 제목, 색 우표, 만난 날, 시각, 소인을 싣는다 */
fun WidgetCanvas.yardMedium(snapshot: WidgetSnapshot, yard: WidgetDay.Yard, hour: Int) {
    val slot = yard.slot(hour)
    // 무대 폭을 액자 폭에 맞추고 무대 아래 끝을 액자 아래 끝에 둔다
    window(yard, slot, snapshot.home, frame = box(12f, 12f, 170f, 146f), stageY = -22.5f)
    label(snapshot.yardLabel, 194f, 22f, 104f)
    slot.title.split("\n").take(2).forEachIndexed { index, line ->
        text(line, system(15f, 700, FuminekoColor.ink), 194f, 46f + index * 22, 158f, minScale = 0.7f)
    }
    toneStamp(slot.tone, 194f, 118f)
    text(yard.met, system(13f, 700, FuminekoColor.ink), 222f, 117f, 130f)
    text(snapshot.hours[hour], system(12f, 400, FuminekoColor.ink3), 222f, 135f, 130f)
    postmark(yard.postmark, 304f, 16f)
}

/** 마당 큰 것. 무대가 넓고 아래에 한 줄 제목과 만난 날을 싣는다 */
fun WidgetCanvas.yardLarge(snapshot: WidgetSnapshot, yard: WidgetDay.Yard, hour: Int) {
    val slot = yard.slot(hour)
    label(snapshot.yardLabel, 16f, 18f, 200f)
    window(yard, slot, snapshot.home, frame = box(16f, 40f, 332f, 276f), stageY = -53.1f)
    toneStamp(slot.tone, 16f, 330f)
    text(slot.oneLine(locale), system(13f, 700, FuminekoColor.ink), 44f, 329f, 300f, minScale = 0.8f)
    text(yard.metLong, system(12f, 400, FuminekoColor.ink3), 44f, 347f, 300f)
}

private fun WidgetCanvas.label(text: String, x: Float, y: Float, width: Float) = text(text, system(10f, 500, FuminekoColor.ink3, spacing = 1.6f), x, y, width)

/** 무대 액자. 넘친 무대는 잘리고, 위쪽은 그늘처럼 18 동안 살짝 어둡다 */
private fun WidgetCanvas.window(yard: WidgetDay.Yard, slot: WidgetDay.Slot, home: String, frame: RectF, stageY: Float) {
    canvas.save()
    canvas.clipRect(frame)
    canvas.drawRect(frame, fill(Color.WHITE))
    canvas.translate(frame.left, frame.top)
    canvas.save()
    canvas.translate(0f, stageY)
    val scale = frame.width() / STAGE_WIDTH
    canvas.scale(scale, scale)
    stage(yard, slot, home)
    canvas.restore()
    val shade = Paint().apply { shader = LinearGradient(0f, 0f, 0f, 18f, Color.argb(46, 0, 0, 0), Color.TRANSPARENT, Shader.TileMode.CLAMP) }
    canvas.drawRect(0f, 0f, frame.width(), 18f, shade)
    canvas.restore()
    canvas.drawRect(frame, stroke(FuminekoColor.fold, 1f))
}

/** 하늘, 간판, 테마, 뒤 친구, 후미, 목도리, 소바, 머리 소품 순으로 겹친다 */
private fun WidgetCanvas.stage(yard: WidgetDay.Yard, slot: WidgetDay.Slot, home: String) {
    val gathered = slot.friends.size == WidgetFriend.entries.size
    image("yard-sky-${slot.sky.name}", 0f, 0f, STAGE_WIDTH, STAGE_HEIGHT)
    homeSign(home, night = slot.sky == WidgetSky.night)
    yard.theme?.let { image("yard-theme-${it.name}", THEME) }
    for (friend in slot.friends) {
        when (friend) {
            WidgetFriend.pote -> image("yard-friend-pote", POTE)
            WidgetFriend.yuzu -> image("yard-friend-yuzu", if (gathered) YUZU_GATHERED else YUZU)
            WidgetFriend.soba -> Unit
        }
    }
    image("yard-fumi-${slot.face.name}", FUMI)
    yard.neck?.let { image("yard-wear-${it.name}", NECK) }
    if (WidgetFriend.soba in slot.friends) image("yard-friend-soba", SOBA)
    yard.head?.let { image("yard-wear-${it.name}", if (it == WidgetHeadWear.nightcap) NIGHTCAP else HEAD) }
}

/** 하늘 그림의 간판에는 한국어가 그려져 있어 간판 바탕색으로 덮고 앱이 넘긴 그 언어의 글을 쓴다 */
private fun WidgetCanvas.homeSign(text: String, night: Boolean) {
    canvas.drawRect(SIGN, fill(if (night) Color.rgb(241, 235, 225) else Color.WHITE))
    val paint = hand(HandSize(8f, 6f), FuminekoColor.brown).apply { alpha = if (night) 217 else 191 }
    text(text, paint, SIGN.left, SIGN.top, SIGN.width(), height = SIGN.height(), align = Align.CENTER, minScale = 0.7f)
}

/** 캡션의 색 우표. 그 시 무대 분위기 색 바탕에 흰 점선 테두리다 */
private fun WidgetCanvas.toneStamp(tone: WidgetTone, x: Float, y: Float) {
    val color = when (tone) {
        WidgetTone.yellow -> FuminekoColor.mood4
        WidgetTone.winter -> FuminekoColor.yardToneWinter
        WidgetTone.night -> FuminekoColor.yardToneNight
        WidgetTone.blossom -> FuminekoColor.yardToneBlossom
    }
    val stamp = box(x, y, 20f, 24f)
    canvas.drawRect(stamp, fill(color))
    dashed(stamp, Color.WHITE, 2f)
}

/** 오른쪽 위 소인. 갈색 원 안에 FUMI와 날짜(M.D)를 둔다 */
private fun WidgetCanvas.postmark(date: String, x: Float, y: Float) {
    canvas.drawCircle(x + 22, y + 22, 22f, stroke(FuminekoColor.postmark, 1.2f))
    text("FUMI", system(7f, 700, FuminekoColor.postmark), x, y + 12, 44f, align = Align.CENTER)
    text(date, system(9f, 700, FuminekoColor.postmark), x + 3, y + 21, 38f, align = Align.CENTER, minScale = 0.7f)
}
