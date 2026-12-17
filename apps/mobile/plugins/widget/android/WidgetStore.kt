package com.fumineko.app.widget

import android.content.Context
import android.util.AtomicFile
import com.fumineko.app.billing.PlayStore
import com.fumineko.app.generated.WidgetContract
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.time.ZonedDateTime
import kotlin.coroutines.resume
import kotlin.time.Duration.Companion.seconds

/** 앱이 쓰고 위젯이 읽는 자료. 앱 내부 저장소의 JSON 한 벌이다 */
object WidgetStore {
    private fun file(context: Context) = AtomicFile(File(context.filesDir, WidgetContract.FILE_NAME))

    /** 쓰는 중에 읽으면 새 파일이 지워질 수 있어 읽기와 쓰기를 한 번에 하나만 한다 */
    @Synchronized
    fun write(context: Context, json: String) {
        val file = file(context)
        val stream = file.startWrite()
        try {
            stream.write(json.toByteArray())
            file.finishWrite(stream)
        } catch (error: Exception) {
            file.failWrite(stream)
            throw error
        }
    }

    /** 앱을 한 번도 열지 않았거나 읽을 수 없으면 null이다 */
    @Synchronized
    fun read(context: Context): WidgetSnapshot? =
        runCatching { file(context).readFully().decodeToString() }.getOrNull()?.let(WidgetSnapshot::decode)

    suspend fun moment(context: Context, kind: WidgetKind): WidgetMoment {
        val snapshot = read(context)
        val now = ZonedDateTime.now()
        val locked = snapshot != null && kind.regularOnly && isLocked(snapshot.dangol, now.toInstant()) { playOwns(context) }
        return WidgetMoment(kind, snapshot, now, locked)
    }

    fun previewMoment(context: Context, kind: WidgetKind): WidgetMoment {
        val locale = read(context)?.locale ?: deviceLocale(context.resources)
        return WidgetMoment.sample(kind, WidgetPainter(context).sampleFor(locale), ZonedDateTime.now())
    }

    /** 이 기기의 Play 계정에 지금 단골을 여는 구매가 있는가. 네트워크가 없으면 Play가 기기에 둔 답을 주고, 묻지 못하면 null이다 */
    private suspend fun playOwns(context: Context): Boolean? {
        val store = PlayStore(context) {}
        try {
            return withTimeoutOrNull(5.seconds) {
                suspendCancellableCoroutine { done ->
                    store.entitlements { read -> if (done.isActive) done.resume(read.getOrNull()?.isNotEmpty()) }
                }
            }
        } finally {
            store.close()
        }
    }
}
