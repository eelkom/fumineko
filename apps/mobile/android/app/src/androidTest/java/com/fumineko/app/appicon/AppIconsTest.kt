package com.fumineko.app.appicon

import android.content.Intent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** 기기의 실제 앱 입구를 바꾸고 끝나면 기본으로 돌려놓는다 */
@RunWith(AndroidJUnit4::class)
class AppIconsTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val icons get() = AppIcons(context)

    private fun entries(): List<String> =
        context.packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(context.packageName), 0)
            .map { it.activityInfo.name.substringAfterLast('.') }

    @Before
    @After
    fun basic() {
        icons.choose(null)
        icons.apply()
    }

    @Test
    fun AC3_고른_것은_바로_답하고_홈_화면은_나갈_때_바뀐다() {
        for (name in AppIcons.ALTERNATES + null) {
            val before = entries()
            icons.choose(name)
            assertEquals(name, icons.chosen())
            assertEquals(before, entries())
            icons.apply()
            assertEquals(listOf(name ?: "AppIcon"), entries())
            assertEquals(name, icons.shown())
            assertEquals(name, icons.chosen())
        }
    }

    @Test
    fun AC3_나가기_전에_원래_것을_다시_고르면_바꿀_것이_없다() {
        icons.choose("AppIconNight")
        icons.choose(null)
        icons.apply()
        assertNull(icons.chosen())
        assertEquals(listOf("AppIcon"), entries())
    }

    @Test
    fun 모르는_이름이면_거절하고_그대로_둔다() {
        assertThrows(IllegalArgumentException::class.java) { icons.choose("AppIconSummer") }
        assertNull(icons.chosen())
    }
}
