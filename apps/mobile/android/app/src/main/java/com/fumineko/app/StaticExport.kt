package com.fumineko.app

import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import com.getcapacitor.Bridge
import com.getcapacitor.BridgeWebViewClient
import java.io.IOException

/**
 * 웹 앱용 정적 빌드(`apps/web` `build:app`)는 페이지마다 폴더의 `index.html`이다(`/ko/app/report/` → `ko/app/report/index.html`).
 * 확장자 없는 경로면 그 폴더의 `index.html`이 묶음에 있을 때 그 경로를, 아니면 null을 준다
 */
fun staticExportPage(path: String, exists: (String) -> Boolean): String? {
    val folder = path.trimEnd('/')
    if (folder.isEmpty() || folder.substringAfterLast('/').contains('.')) return null
    return "$folder/index.html".takeIf(exists)
}

/**
 * Capacitor는 확장자 없는 경로를 모두 첫 파일로 보내 새로 읽기와 약관 링크가 오늘 화면으로 떨어지므로, 그 페이지 파일의 주소로 바꿔 넘긴다.
 * 묶음에 없는 주소는 그대로 넘겨 첫 파일(언어를 골라 오늘 화면을 연다)이 열린다
 */
class StaticExportClient(private val bridge: Bridge) : BridgeWebViewClient(bridge) {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val page = request.url.takeIf { it.host == bridge.host }?.path?.let { staticExportPage(it, ::isBundled) }
        return super.shouldInterceptRequest(view, if (page == null) request else PageRequest(request, page))
    }

    private fun isBundled(path: String): Boolean =
        try {
            bridge.context.assets.open(Bridge.DEFAULT_WEB_ASSET_DIR + path).close()
            true
        } catch (_: IOException) {
            false
        }
}

/** 주소만 페이지 파일로 바꾼 요청 */
private class PageRequest(private val original: WebResourceRequest, private val page: String) : WebResourceRequest by original {
    override fun getUrl(): Uri = original.url.buildUpon().path(page).build()
}
