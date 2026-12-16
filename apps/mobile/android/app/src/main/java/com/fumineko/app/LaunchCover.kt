package com.fumineko.app

import android.animation.ObjectAnimator
import android.app.Activity
import android.graphics.drawable.Drawable
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.appcompat.content.res.AppCompatResources
import androidx.core.animation.doOnEnd

/**
 * 시스템 시작 화면이 걷힌 뒤 웹 화면이 처음 그려질 때까지 같은 바탕과 후미에 이름을 더해 창 전체를 덮는다.
 * 웹의 준비 신호가 오거나 5초가 지나면 흐려지며 걷힌다. 화면을 만들 때 한 번뿐이라 웹 화면을 새로 읽어도 다시 덮지 않는다.
 * 창의 안쪽 여백(상태 표시줄과 내비게이션 막대)까지 덮도록 뷰가 아니라 창 위에 그린다
 */
class LaunchCover private constructor(private val window: View, private val picture: Drawable) {
    /** 덮여 있는가. 걷히는 동안의 누르기가 아래 웹 화면으로 가지 않게 끝까지 참이다 */
    var isCovering = true
        private set
    private var isLeaving = false
    private val fit = View.OnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> picture.setBounds(0, 0, window.width, window.height) }

    private fun cover() {
        picture.setBounds(0, 0, window.width, window.height)
        window.addOnLayoutChangeListener(fit)
        window.overlay.add(picture)
        window.postDelayed(::leave, TIMEOUT_MS)
    }

    private fun leave() {
        if (isLeaving) return
        isLeaving = true
        ObjectAnimator.ofInt(picture, "alpha", 255, 0).setDuration(FADE_MS).apply {
            doOnEnd {
                window.overlay.remove(picture)
                window.removeOnLayoutChangeListener(fit)
                isCovering = false
            }
        }.start()
    }

    /** 웹이 `window.fuminekoLaunchReady.postMessage(null)`로 부른다. 웹뷰의 다른 스레드에서 온다 */
    private inner class ReadyListener {
        @JavascriptInterface
        fun postMessage(@Suppress("UNUSED_PARAMETER") body: String?) {
            window.post(::leave)
        }
    }

    companion object {
        /** 준비 신호의 이름. `apps/web/src/platform/launchCover/LaunchReady.tsx`의 `LAUNCH_READY_HANDLER`와 같다 */
        private const val READY_HANDLER = "fuminekoLaunchReady"
        private const val TIMEOUT_MS = 5000L

        /** 모션 토큰 `duration.fast`와 같다 */
        private const val FADE_MS = 200L

        /** 창을 덮고 준비 신호를 기다린다. 첫 문서를 부르기 전에 불러야 신호를 받는 이름이 문서에 들어간다 */
        fun show(activity: Activity, webView: WebView): LaunchCover? {
            val picture = AppCompatResources.getDrawable(activity, R.drawable.launch_cover)?.mutate() ?: return null
            val cover = LaunchCover(activity.window.decorView, picture)
            webView.addJavascriptInterface(cover.ReadyListener(), READY_HANDLER)
            cover.cover()
            return cover
        }
    }
}
