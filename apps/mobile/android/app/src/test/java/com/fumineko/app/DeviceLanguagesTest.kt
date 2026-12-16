package com.fumineko.app

import org.junit.Assert.assertEquals
import org.junit.Test

class DeviceLanguagesTest {
    @Test
    fun `AC-9 기기 언어를 목록 순서 그대로 넘긴다`() {
        assertEquals("window.fuminekoDeviceLanguages = [\"fr-FR\",\"ja-JP\",\"en-US\"];", deviceLanguagesScript(listOf("fr-FR", "ja-JP", "en-US")))
    }

    @Test
    fun `AC-9 언어 태그가 아닌 글자는 스크립트에 넣지 않는다`() {
        assertEquals("window.fuminekoDeviceLanguages = [\"koalert1\"];", deviceLanguagesScript(listOf("ko\";alert(1)//")))
    }
}
