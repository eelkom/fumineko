package com.fumineko.app.widget

import android.content.Context
import android.content.ContextWrapper
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.io.IOException
import kotlin.concurrent.thread

/** 앱의 실제 자료를 건드리지 않게 임시 폴더에 쓴다 */
@RunWith(AndroidJUnit4::class)
class WidgetStoreTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val folder = File(instrumentation.targetContext.cacheDir, "widget-store").apply { mkdirs() }
    private val context: Context = object : ContextWrapper(instrumentation.targetContext) {
        override fun getFilesDir() = folder
    }
    private val json = instrumentation.context.assets.open("widget-snapshot.json").bufferedReader().use { it.readText() }

    private fun inLocale(locale: String) = json.replaceFirst("\"locale\":\"ko\"", "\"locale\":\"$locale\"")

    @After
    fun clear() {
        folder.setWritable(true)
        folder.deleteRecursively()
    }

    @Test
    fun AC4_쓰는_동안_읽어도_온전한_자료만_보이고_마지막_것이_남는다() {
        WidgetStore.write(context, json)
        val writer = thread { repeat(200) { WidgetStore.write(context, inLocale(if (it % 2 == 0) "en" else "ja")) } }
        while (writer.isAlive) assertNotNull(WidgetStore.read(context))
        assertEquals("ja", WidgetStore.read(context)?.locale)
    }

    @Test
    fun AC4_쓰지_못하면_알리고_앞의_자료가_남는다() {
        assertNull(WidgetStore.read(context))
        WidgetStore.write(context, json)
        folder.setWritable(false)
        assertThrows(IOException::class.java) { WidgetStore.write(context, inLocale("en")) }
        assertEquals("ko", WidgetStore.read(context)?.locale)
    }
}
