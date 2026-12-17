package com.fumineko.app.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.updateAll
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.ZonedDateTime

/** 놓인 위젯을 모두 다시 그린다 */
object WidgetRefresh {
    private val turns = MutableStateFlow(0)

    /** 다시 그릴 때마다 오르는 수. 살아 있는 위젯 화면이 이것을 보고 자료를 새로 읽는다 */
    val turn = turns.asStateFlow()

    suspend fun all(context: Context) {
        // 그리다 멈춰도 다음 갱신은 이어지게 알람부터 건다
        WidgetAlarm.schedule(context)
        turns.update { it + 1 }
        for (widget in listOf(FumiWidget(), CalendarWidget(), LetterWidget(), YardWidget())) widget.updateAll(context)
    }
}

/**
 * 다음에 모습이 바뀔 때 하나에만 거는 알람. 정확한 알람 권한 없이 쓰는 부정확한 알람이라 10분 안에 울리고,
 * 화면이 꺼져 쉬는 휴대폰은 깨우지 않고 켤 때 울린다
 */
object WidgetAlarm {
    private val WINDOW = Duration.ofMinutes(10)

    fun schedule(context: Context) {
        val alarms = context.getSystemService(AlarmManager::class.java)
        val intent = Intent(context, WidgetRefreshReceiver::class.java)
        val pending = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val placed = RECEIVERS.filterValues { isPlaced(context, it) }.keys
        val snapshot = WidgetStore.read(context)
        // 자료가 없으면 앱이 자료를 쓰며 다시 그리게 할 때까지 바뀔 것이 없다
        if (placed.isEmpty() || snapshot == null) return alarms.cancel(pending)
        val next = nextRedraw(ZonedDateTime.now(), hourly = placed.any { it.hourly }, until = snapshot.dangol.until)
        alarms.setWindow(AlarmManager.RTC, next.toEpochMilli(), WINDOW.toMillis(), pending)
    }

    private fun isPlaced(context: Context, receiver: Class<out FuminekoWidgetReceiver>) =
        AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, receiver)).isNotEmpty()
}

private val RECEIVERS = mapOf(
    WidgetKind.FUMI to FumiWidgetReceiver::class.java,
    WidgetKind.CALENDAR to CalendarWidgetReceiver::class.java,
    WidgetKind.LETTER to LetterWidgetReceiver::class.java,
    WidgetKind.YARD to YardWidgetReceiver::class.java,
)

/** 걸어 둔 알람이 울렸거나 시각, 시간대, 기기 언어가 바뀌었거나, 휴대폰을 다시 켰거나 앱을 업데이트했을 때 다시 그린다 */
class WidgetRefreshReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        CoroutineScope(Dispatchers.Default).launch {
            try {
                WidgetRefresh.all(context.applicationContext)
            } finally {
                pending.finish()
            }
        }
    }
}

/** 위젯 고르기 화면의 예시를 앱 언어로 바꿔 둔다. Android 15부터 있고, 시스템이 횟수를 제한해 언어나 앱 판이 바뀔 때만 넘긴다 */
object WidgetPreviews {
    suspend fun publish(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
        val memory = context.getSharedPreferences("fumineko.widget", Context.MODE_PRIVATE)
        val installed = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
        val manager = GlanceAppWidgetManager(context)
        val wanted = "${WidgetStore.read(context)?.locale} $installed"
        for ((kind, receiver) in RECEIVERS) {
            if (memory.getString(kind.name, null) == wanted) continue
            if (manager.setWidgetPreviews(receiver.kotlin) == GlanceAppWidgetManager.SET_WIDGET_PREVIEWS_RESULT_SUCCESS) {
                memory.edit().putString(kind.name, wanted).apply()
            }
        }
    }
}
