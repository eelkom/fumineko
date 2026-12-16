package com.fumineko.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class StaticExportTest {
    private val bundled = setOf("/ko/app/index.html", "/ko/app/me/index.html", "/ko/terms/index.html")

    private fun page(path: String) = staticExportPage(path) { it in bundled }

    @Test
    fun `AC-2 페이지 주소는 그 폴더의 index html이다`() {
        assertEquals("/ko/app/me/index.html", page("/ko/app/me/"))
        assertEquals("/ko/app/me/index.html", page("/ko/app/me"))
        assertEquals("/ko/terms/index.html", page("/ko/terms/"))
    }

    @Test
    fun `AC-2 묶음에 없는 주소와 첫 주소는 바꾸지 않아 첫 파일로 간다`() {
        assertNull(page("/ko/nowhere/"))
        assertNull(page("/"))
        assertNull(page(""))
    }

    @Test
    fun `AC-2 파일 주소는 건드리지 않는다`() {
        assertNull(staticExportPage("/_next/static/a.js") { true })
        assertNull(staticExportPage("/ko/app/me/index.txt") { true })
    }
}
