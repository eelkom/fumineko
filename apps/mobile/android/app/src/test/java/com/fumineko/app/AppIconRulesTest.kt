package com.fumineko.app

import com.fumineko.app.appicon.Leaving
import com.fumineko.app.appicon.mayChangeIcon
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AppIconRulesTest {
    private val left = Leaving(byUser = true, openedOther = false, screenOn = true, alone = true, busy = false)

    @Test
    fun `AC-3 사람이 앱을 나가면 바꾼다`() = assertTrue(mayChangeIcon(left))

    @Test
    fun `AC-4 화면을 끄거나 앱이 연 화면이 가리면 바꾸지 않는다`() {
        assertFalse(mayChangeIcon(left.copy(screenOn = false)))
        assertFalse(mayChangeIcon(left.copy(openedOther = true)))
        assertFalse(mayChangeIcon(left.copy(alone = false)))
    }

    @Test
    fun `AC-4 전화나 알람이 덮은 것은 나간 것이 아니다`() = assertFalse(mayChangeIcon(left.copy(byUser = false)))

    @Test
    fun `AC-4 보내지 않은 기록이나 열어 둔 창이 있으면 바꾸지 않는다`() = assertFalse(mayChangeIcon(left.copy(busy = true)))
}
