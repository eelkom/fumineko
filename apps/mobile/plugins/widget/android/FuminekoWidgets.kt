package com.fumineko.app.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.glance.BitmapImageProvider
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.ContentScale
import androidx.glance.layout.fillMaxSize
import com.fumineko.app.MainActivity
import com.fumineko.app.R
import com.fumineko.app.generated.FuminekoColor
import kotlinx.coroutines.flow.map

/** 홈 화면 위젯 하나. 그림 한 장을 싣고, 누르면 앱 전용 주소로 앱의 알맞은 화면을 연다 */
abstract class FuminekoWidget(private val kind: WidgetKind) : GlanceAppWidget() {
    override val sizeMode = SizeMode.Exact

    /** 위젯 고르기 화면의 크기(시안 중간 크기) */
    override val previewSizeMode = SizeMode.Responsive(setOf(DpSize(WidgetShape.MEDIUM.width.dp, WidgetShape.MEDIUM.height.dp)))

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val turn = WidgetRefresh.turn.value
        val first = WidgetStore.moment(context, kind)
        provideContent {
            // Glance는 그린 뒤 잠깐 같은 화면을 살려 두고 그동안에는 provideGlance를 다시 부르지 않는다. 다시 그리라는 신호마다 자료를 새로 읽는다
            val moment by remember {
                turnsAfter(turn, WidgetRefresh.turn).map { WidgetStore.moment(context, kind) }
            }.collectAsState(first)
            Picture(context, moment, ContentScale.FillBounds)
        }
    }

    /** 덮개 없는 예시. 앱 자료가 있으면 앱 언어, 없으면 기기 언어다 */
    override suspend fun providePreview(context: Context, widgetCategory: Int) {
        val moment = WidgetStore.previewMoment(context, kind)
        // 고르기 화면의 칸은 시안과 비율이 달라, 늘리지 않고 남는 자리를 종이색으로 둔다
        provideContent { Picture(context, moment, ContentScale.Fit) }
    }
}

/** Android 12 앞은 시스템이 위젯 모서리를 깎지 않아 그림에서 깎고 바탕을 깔지 않는다 */
private val DRAWS_CORNER = Build.VERSION.SDK_INT < Build.VERSION_CODES.S

@Composable
private fun Picture(context: Context, moment: WidgetMoment, scale: ContentScale) {
    val size = LocalSize.current
    val (width, height) = size.width.value to size.height.value
    val corner = if (DRAWS_CORNER) context.resources.getDimension(R.dimen.widget_corner) / context.resources.displayMetrics.density else 0f
    val bitmap = remember(moment, size) { WidgetPainter(context).draw(moment, width, height, corner) }
    val paper = if (DRAWS_CORNER) GlanceModifier else GlanceModifier.background(Color(FuminekoColor.bg)).cornerRadius(R.dimen.widget_corner)
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(moment.kind.link(moment.locked)), context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    Image(
        provider = BitmapImageProvider(bitmap),
        contentDescription = moment.describe(moment.kind.shape(width, height), context.getString(R.string.widget_empty)),
        contentScale = scale,
        modifier = paper.fillMaxSize().appWidgetBackground().clickable(actionStartActivity(open)),
    )
}

class FumiWidget : FuminekoWidget(WidgetKind.FUMI)

class CalendarWidget : FuminekoWidget(WidgetKind.CALENDAR)

class LetterWidget : FuminekoWidget(WidgetKind.LETTER)

class YardWidget : FuminekoWidget(WidgetKind.YARD)

/** 위젯을 놓거나 휴대폰을 켠 뒤 시스템이 그려 달라고 할 때 다음 갱신도 함께 걸어 둔다 */
abstract class FuminekoWidgetReceiver(override val glanceAppWidget: GlanceAppWidget) : GlanceAppWidgetReceiver() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        WidgetAlarm.schedule(context)
    }
}

class FumiWidgetReceiver : FuminekoWidgetReceiver(FumiWidget())

class CalendarWidgetReceiver : FuminekoWidgetReceiver(CalendarWidget())

class LetterWidgetReceiver : FuminekoWidgetReceiver(LetterWidget())

class YardWidgetReceiver : FuminekoWidgetReceiver(YardWidget())
