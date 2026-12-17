package com.fumineko.app.widget

import android.graphics.RectF
import com.fumineko.app.generated.FuminekoColor

val BUBBLE_TEXT = HandSize(17f, 14f)
private const val BUBBLE_X = 145.6f
private const val BUBBLE_Y = 8.3f
private const val BUBBLE_HEIGHT = 40.4f
private const val BUBBLE_MAX_WIDTH = 202.4f
private const val BAND_SLOTS = 5

/** 후미 작은 위젯. 왼쪽 경계에서 나오는 후미, 만난 날과 오늘 상태 두 줄, 오른쪽 위 오늘 우표다 */
fun WidgetCanvas.fumiSmall(fumi: WidgetDay.Fumi) {
    smallFumi(sent = fumi.state == WidgetDay.FumiState.sent, y = 70f)
    metLines(fumi, metWidth = 112f, statusY = 32f, statusColor = FuminekoColor.inkWarm)
    stamp(fumi.stamp, 128f, 16f, 26f, 31.2f)
}

/** 후미 중간 위젯. 허리 우표가 왼쪽 끝까지 이어지는 후미와 말풍선이다. 얼굴은 보내기 전 기본, 보낸 뒤 반가움, 쉰 날 쉼이다 */
fun WidgetCanvas.fumiMedium(fumi: WidgetDay.Fumi) {
    image("fumi-medium-${fumi.state.name}", 0f, 40f, WidgetShape.MEDIUM.width, 130f)
    // 가장 최근 마디가 머리 쪽 끝 칸이고, 마디가 다섯보다 적으면 왼쪽 칸은 빈 허리로 남는다
    val band = fumi.band.takeLast(BAND_SLOTS)
    band.forEachIndexed { index, pattern -> bandStamp(pattern, 1.32f + (BAND_SLOTS - band.size + index) * 48.005f, 40f + 82.39f, 28.56f, 17.63f) }
    metLines(fumi, metWidth = 125f, statusY = 35f, statusColor = FuminekoColor.ink)
    bubble(fumi.bubble)
}

/** 앱을 한 번도 열지 않아 자료가 없을 때. 후미와 앱을 열어 후미를 만나 보라는 한 줄이다 */
fun WidgetCanvas.empty(text: String, shape: WidgetShape) {
    lines(text, system(13f, 700, FuminekoColor.ink), 14f, 14f, shape.width - 28, maxLines = 2)
    smallFumi(sent = false, y = shape.height - 100)
}

private fun WidgetCanvas.smallFumi(sent: Boolean, y: Float) = image(if (sent) "fumi-small-sent" else "fumi-small-waiting", 0f, y, 170f, 86f)

private fun WidgetCanvas.metLines(fumi: WidgetDay.Fumi, metWidth: Float, statusY: Float, statusColor: Int) {
    text(fumi.met, system(17f, 700, FuminekoColor.ink), 14f, 11f, metWidth, minScale = 0.7f)
    text(fumi.status, system(11f, 400, statusColor), 14f, statusY, 110f, minScale = 0.8f)
}

/** 오늘 화면과 같은 말풍선(크림 바탕, 갈색 테두리, 점 둘). 글에 맞춰 줄고, 두 줄인 말은 첫 줄만 싣는다 */
private fun WidgetCanvas.bubble(text: String) {
    val line = text.substringBefore("\n")
    val paint = hand(BUBBLE_TEXT, FuminekoColor.ink)
    // 앱처럼 일본어는 글자가 넓어 옆 여백을 줄인다
    val padding = if (locale == "ja") 10f else 14f
    val width = minOf(BUBBLE_MAX_WIDTH, paint.measureText(line) + padding * 2)
    val box = RectF(BUBBLE_X, BUBBLE_Y, BUBBLE_X + width, BUBBLE_Y + BUBBLE_HEIGHT)
    canvas.drawRoundRect(box, 17.47f, 17.47f, fill(FuminekoColor.cream))
    canvas.drawRoundRect(box, 17.47f, 17.47f, stroke(FuminekoColor.brown, 1.94f))
    text(line, paint, box.left + padding, box.top, width - padding * 2 + 0.1f, height = BUBBLE_HEIGHT, minScale = 0.7f)
    // 말풍선과 후미를 잇는 점. 두 귀 사이 위인 125를 넘지 않고, 짧은 말풍선은 오른쪽 끝에서 22 안쪽이다
    val dotX = box.left + minOf(125f, width - 22)
    dot(dotX, box.bottom + 10, 4.2f, 2f)
    dot(dotX + 8, box.bottom + 19, 2.8f, 1.6f)
}

private fun WidgetCanvas.dot(x: Float, y: Float, radius: Float, line: Float) {
    canvas.drawCircle(x, y, radius, fill(FuminekoColor.cream))
    canvas.drawCircle(x, y, radius, stroke(FuminekoColor.brown, line))
}
