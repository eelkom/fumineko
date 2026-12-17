package com.fumineko.app.appicon

import android.app.ActivityManager
import android.os.PowerManager
import com.fumineko.app.MainActivity
import com.getcapacitor.JSObject
import com.getcapacitor.Logger
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

/** 홈 화면 앱 아이콘을 바꾸는 자체 플러그인. 이름과 메서드는 iOS와 같고, 웹 화면이 `@/platform/appIcon/appIconBridge`로 부른다 */
@CapacitorPlugin(name = "FuminekoAppIcon")
class FuminekoAppIconPlugin : Plugin() {
    @PluginMethod
    fun get(call: PluginCall) {
        call.resolve(JSObject().put("supported", true).put("name", AppIcons(context).chosen() ?: JSONObject.NULL))
    }

    @PluginMethod
    fun set(call: PluginCall) {
        try {
            AppIcons(context).choose(call.getString("name"))
            call.resolve()
        } catch (error: Exception) {
            call.reject("could not change the app icon", error)
        }
    }

    /** 사람이 앱을 나갔을 때만 바꾼다. 미루면 적어 둔 것이 남아 다음에 나갈 때 다시 본다 */
    override fun handleOnStop() {
        if (!AppIcons(context).waiting || !mayChangeIcon(leaving(busy = false))) return
        bridge.webView.evaluateJavascript(BUSY_SCRIPT) { answer ->
            try {
                // 답을 기다리는 사이에 돌아왔을 수 있어 다시 본다. 답을 모르면 미룬다
                if (mayChangeIcon(leaving(busy = answer != "false"))) AppIcons(context).apply()
            } catch (error: Exception) {
                Logger.error("could not change the app icon", error)
            }
        }
    }

    private fun leaving(busy: Boolean): Leaving {
        val main = activity as MainActivity
        return Leaving(
            byUser = main.leftByUser,
            openedOther = main.openedOther,
            screenOn = context.getSystemService(PowerManager::class.java).isInteractive,
            alone = isAlone(),
            busy = busy,
        )
    }

    /** 결제 창처럼 같은 작업에 쌓인 화면이 없는가. 작업이 이미 사라졌으면 모르니 아니라고 본다 */
    private fun isAlone(): Boolean = try {
        context.getSystemService(ActivityManager::class.java).appTasks.all { (it.taskInfo?.numActivities ?: 0) <= 1 }
    } catch (error: IllegalArgumentException) {
        false
    }
}
