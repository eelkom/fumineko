package com.fumineko.app.appicon

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED
import android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED
import android.content.pm.PackageManager.DONT_KILL_APP
import android.os.Build
import androidx.core.content.edit

/**
 * 홈 화면 아이콘. Android에는 아이콘을 바꾸는 기능이 없어, 매니페스트에 아이콘마다 둔 앱 입구(activity-alias) 가운데 하나만 켠다.
 * 입구를 끄면 시스템이 그 입구로 켠 앱 화면을 닫으므로, 고른 것은 적어 두고(choose) 앱을 나갈 때 바꾼다(apply).
 * 이름은 `packages/contracts`의 `APP_ICONS`이고 null이면 기본 아이콘이다
 */
class AppIcons(private val context: Context) {
    private val manager = context.packageManager
    private val memory = context.getSharedPreferences("fumineko.appIcon", Context.MODE_PRIVATE)

    /** 나갈 때 바꿀 것이 있는가 */
    val waiting get() = memory.contains(NEXT)

    /** 나갈 때 바꿀 것이 있으면 그것, 없으면 홈 화면에 있는 것 */
    fun chosen(): String? = if (waiting) memory.getString(NEXT, null)?.ifEmpty { null } else shown()

    /** 홈 화면에 있는 것 */
    fun shown(): String? = ALTERNATES.firstOrNull { manager.getComponentEnabledSetting(entry(it)) == COMPONENT_ENABLED_STATE_ENABLED }

    fun choose(name: String?) {
        require(name == null || name in ALTERNATES) { "unknown icon $name" }
        memory.edit(commit = true) { if (name == shown()) remove(NEXT) else putString(NEXT, name.orEmpty()) }
    }

    /** 고른 것이 홈 화면과 다르면 바꾼다 */
    fun apply() {
        if (!waiting) return
        val name = chosen()
        // 켠 입구가 하나도 없는 순간이 없게 새것을 먼저 켠다
        val states = listOf(name to COMPONENT_ENABLED_STATE_ENABLED) + (ALTERNATES + null).filter { it != name }.map { it to COMPONENT_ENABLED_STATE_DISABLED }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            manager.setComponentEnabledSettings(states.map { (icon, state) -> PackageManager.ComponentEnabledSetting(entry(icon), state, DONT_KILL_APP) })
        } else {
            for ((icon, state) in states) manager.setComponentEnabledSetting(entry(icon), state, DONT_KILL_APP)
        }
        memory.edit { remove(NEXT) }
    }

    private fun entry(name: String?) = ComponentName(context.packageName, "com.fumineko.app.${name ?: "AppIcon"}")

    companion object {
        val ALTERNATES = listOf("AppIconLong", "AppIconShort", "AppIconNight", "AppIconWinter")
        private const val NEXT = "next"
    }
}
