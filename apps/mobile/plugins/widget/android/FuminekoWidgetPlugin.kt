package com.fumineko.app.widget

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * 홈 화면 위젯에 자료를 넘기는 자체 플러그인. 이름과 메서드는 iOS와 같고, 웹 화면이 `@/platform/widget/widgetBridge`로 부른다.
 * 받은 JSON(모양은 `packages/contracts`의 `widget`)을 앱 내부 저장소에 그대로 쓰고 놓인 위젯을 곧바로 다시 그린다
 */
@CapacitorPlugin(name = "FuminekoWidget")
class FuminekoWidgetPlugin : Plugin() {
    @PluginMethod
    fun save(call: PluginCall) {
        val json = call.getString("json") ?: return call.reject("json is required")
        val context = context.applicationContext
        // Capacitor는 플러그인을 한 스레드에서 차례로 부른다. 여기서 바로 써야 연달아 온 자료의 순서가 지켜진다
        try {
            WidgetStore.write(context, json)
        } catch (error: Exception) {
            return call.reject("could not write widget data", error)
        }
        CoroutineScope(Dispatchers.Default).launch {
            try {
                WidgetRefresh.all(context)
                call.resolve()
            } catch (error: Exception) {
                return@launch call.reject("could not redraw widgets", error)
            }
            // 예시를 바꾸지 못해도 위젯은 그대로이고 다음에 자료를 넘길 때 다시 한다
            runCatching { WidgetPreviews.publish(context) }
        }
    }
}
