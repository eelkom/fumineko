package com.fumineko.app.widget

import com.fumineko.app.generated.FuminekoColor

/** 편지 본문. 세 줄이 들어가고 넘치면 말줄임한다 */
val LETTER_BODY = HandSize(20f, 15f)
const val LETTER_BODY_WIDTH = 216f
const val LETTER_BODY_LINES = 3
private val LETTER_SIGN = HandSize(17f, 13f)

/** 후미의 편지. 그날 후미가 두고 간 소식을 펼친 편지로 보이고, 아래 담장 너머로 후미가 상체를 내민다 */
fun WidgetCanvas.letter(letter: WidgetDay.Letter) {
    text(letter.date, system(11f, 500, FuminekoColor.inkWarm), 18f, 16f, 200f)
    lines(letter.body, hand(LETTER_BODY, FuminekoColor.ink), 18f, 40f, LETTER_BODY_WIDTH, LETTER_BODY_LINES, gap = 4f)
    text(letter.sign, hand(LETTER_SIGN, FuminekoColor.brown), 18f, 121f, 200f)
    peek(centerX = 306.5f, y = 87.6f, width = 101.4f, wallX = 18f, wallWidth = 328f, wallLine = 2.7f)
}
