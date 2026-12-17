package com.fumineko.app

import android.content.Intent
import android.content.IntentSender
import android.graphics.Color
import android.os.Bundle
import android.view.MotionEvent
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.fumineko.app.appicon.FuminekoAppIconPlugin
import com.fumineko.app.billing.FuminekoBillingPlugin
import com.fumineko.app.widget.FuminekoWidgetPlugin
import com.getcapacitor.BridgeActivity
import com.getcapacitor.CapConfig

/** 앱에 묶은 웹 정적 빌드를 여는 화면. 기본과 다른 것은 페이지 주소, 기기 언어 넘기기, 켜는 화면이다 */
class MainActivity : BridgeActivity() {
    private var launchCover: LaunchCover? = null

    /** 앱이 스스로 다른 화면(웹 페이지, 스토어, 메일)을 열어 자리를 비운 상태인가. 사람이 앱을 나간 것과 가른다 */
    var openedOther = false
        private set

    /** 사람이 홈, 최근 앱, 뒤로 가기로 앱을 나갔는가. 전화나 알람이 화면을 덮은 것과 가른다 */
    var leftByUser = false
        private set

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        // 화면이 밝은 종이 하나라, 시스템이 어두운 모드여도 막대의 글자를 어둡게 둔다
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO)
        config = lightBarsConfig()
        registerPlugin(FuminekoAppIconPlugin::class.java)
        registerPlugin(FuminekoBillingPlugin::class.java)
        registerPlugin(FuminekoWidgetPlugin::class.java)
        forgetUsedWidgetLink(savedInstanceState)
        super.onCreate(savedInstanceState)
        val clear = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = clear, navigationBarStyle = clear)
    }

    /**
     * 위젯이 연 화면은 누른 그때만 연다. 시스템은 앱을 처음 켠 주소를 기억해 두었다가, 종료된 앱을 최근 앱 목록에서 열거나
     * 되살릴 때 다시 넘긴다. 그대로 두면 평소 첫 화면 대신 예전에 누른 위젯의 화면이 열린다
     */
    private fun forgetUsedWidgetLink(savedInstanceState: Bundle?) {
        val reopened = savedInstanceState != null || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        if (reopened && intent.scheme == "fumineko") intent = Intent(this, MainActivity::class.java).setAction(Intent.ACTION_MAIN)
    }

    /**
     * 막대 플러그인은 화면을 만든 뒤와 설정이 바뀔 때마다 시스템의 어두운 모드를 보고 글자를 다시 칠한다. 어두운 글자로 못 박는다.
     * `capacitor.config.ts`에 적으면 iOS도 읽어 상태 표시줄이 바뀌므로 여기서 넣는다
     */
    private fun lightBarsConfig(): CapConfig =
        CapConfig.loadDefault(this).also { it.getPluginConfiguration("SystemBars").configJSON.put("style", "LIGHT") }

    /** 화면이 만들어진 뒤, 첫 문서를 부르기 전에 불린다 */
    override fun load() {
        findViewById<WebView>(com.getcapacitor.android.R.id.webview)?.let { webView ->
            launchCover = LaunchCover.show(this, webView)
            addDeviceLanguages(webView)
        }
        super.load()
        bridge.webViewClient = StaticExportClient(bridge)
    }

    override fun dispatchTouchEvent(event: MotionEvent): Boolean = launchCover?.isCovering == true || super.dispatchTouchEvent(event)

    @Suppress("DEPRECATION")
    @Deprecated("Deprecated in Java")
    override fun startActivityForResult(intent: Intent, requestCode: Int, options: Bundle?) {
        super.startActivityForResult(intent, requestCode, options)
        openedOther = true
    }

    /** 시스템 창(Google 계정 고르기)은 이 길로 열린다. 그 창에서 계정 추가로 넘어가도 앱을 나간 것이 아니다 */
    @Suppress("DEPRECATION")
    @Deprecated("Deprecated in Java")
    override fun startIntentSenderForResult(intent: IntentSender, requestCode: Int, fillIn: Intent?, mask: Int, values: Int, extraFlags: Int, options: Bundle?) {
        super.startIntentSenderForResult(intent, requestCode, fillIn, mask, values, extraFlags, options)
        openedOther = true
    }

    override fun onResume() {
        super.onResume()
        openedOther = false
        leftByUser = false
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        leftByUser = true
    }

    /** 뒤로 가기로 나갈 때(`minimizeApp`) 불린다. 이때는 onUserLeaveHint가 오지 않을 수 있다 */
    override fun moveTaskToBack(nonRoot: Boolean): Boolean {
        leftByUser = true
        return super.moveTaskToBack(nonRoot)
    }

    /** 첫 파일이 언어를 고르기 전에 기기 언어 목록을 넣는다. 앱별 언어를 정했으면 그 언어가 맨 앞이다. 넣지 못하는 오래된 웹뷰는 자기 언어 목록으로 고른다 */
    private fun addDeviceLanguages(webView: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
        val locales = resources.configuration.locales
        val tags = List(locales.size()) { locales[it].toLanguageTag() }
        WebViewCompat.addDocumentStartJavaScript(webView, deviceLanguagesScript(tags), setOf("https://localhost"))
    }
}
