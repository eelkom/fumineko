package com.fumineko.app.widget

import com.fumineko.app.generated.WidgetContract
import com.fumineko.app.generated.WidgetFace
import com.fumineko.app.generated.WidgetFriend
import com.fumineko.app.generated.WidgetHeadWear
import com.fumineko.app.generated.WidgetNeckWear
import com.fumineko.app.generated.WidgetPattern
import com.fumineko.app.generated.WidgetSky
import com.fumineko.app.generated.WidgetStamp
import com.fumineko.app.generated.WidgetTone
import com.fumineko.app.generated.WidgetYardTheme
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate

/**
 * 앱이 쓰는 위젯 자료. 모양의 정본은 `packages/contracts`의 `widget`이고 여기는 그것을 읽기만 한다.
 * 문구는 앱이 고른 언어로 이미 풀어 쓴 글이다. 한 줄 기록 글은 담기지 않는다
 */
data class WidgetSnapshot(
    val locale: String,
    val dangol: Dangol,
    val yardLabel: String,
    val home: String,
    /** 0시부터 23시까지의 시각 글 */
    val hours: List<String>,
    val lock: Lock,
    /** 앱을 연 날부터 날짜 순서로 이어진 날들(보통 14일) */
    val days: List<WidgetDay>,
) {
    /** 단골인가. byAccount면 계정 기록으로 열렸다(아니면 이 기기의 Play 구매). until은 이어지지 않는 단골이 끝나는 시각이다 */
    data class Dangol(val regular: Boolean, val until: Instant?, val byAccount: Boolean)

    data class Lock(val yard: String, val calendar: String, val letter: String, val body: String, val action: String)

    /** 그 날짜의 자료. 첫날보다 앞이면 첫날, 마지막 날을 지났으면 마지막 날에 머문다 */
    fun day(on: LocalDate): WidgetDay = days.firstOrNull { it.date == on } ?: if (on < days.first().date) days.first() else days.last()

    companion object {
        /** 모르는 버전, 깨진 JSON, 모르는 이름, 빈 자료는 모두 자료 없음(null)이다 */
        fun decode(json: String): WidgetSnapshot? = runCatching { read(JSONObject(json)) }.getOrNull()

        private fun read(root: JSONObject): WidgetSnapshot {
            require(root.getInt("version") == WidgetContract.VERSION)
            val dangol = root.getJSONObject("dangol")
            val yard = root.getJSONObject("yard")
            val lock = root.getJSONObject("lock")
            return WidgetSnapshot(
                locale = root.getString("locale"),
                dangol = Dangol(
                    regular = dangol.getBoolean("regular"),
                    until = dangol.textOrNull("until")?.let { runCatching { Instant.parse(it) }.getOrNull() },
                    byAccount = dangol.textOrNull("source") == "account",
                ),
                yardLabel = yard.getString("label"),
                home = yard.getString("home"),
                hours = yard.getJSONArray("hours").strings(),
                lock = Lock(lock.getString("yard"), lock.getString("calendar"), lock.getString("letter"), lock.getString("body"), lock.getString("action")),
                days = root.getJSONArray("days").objects().map(WidgetDay::read),
            ).also { snapshot ->
                require(snapshot.days.isNotEmpty() && snapshot.hours.size == 24)
            }
        }
    }
}

data class WidgetDay(val date: LocalDate, val fumi: Fumi, val week: Week, val month: Month, val letter: Letter, val yard: Yard) {
    @Suppress("EnumEntryName")
    enum class FumiState { waiting, sent, rested }

    /** band는 허리 우표 무늬이고 엉덩이 쪽부터 머리 쪽까지다 */
    data class Fumi(val state: FumiState, val stamp: WidgetStamp, val met: String, val status: String, val bubble: String, val band: List<WidgetPattern>)

    data class Cell(val day: Int, val weekday: String, val stamp: WidgetStamp, val today: Boolean)

    data class Week(val title: String, val subtitle: String, val days: List<Cell>)

    /** weekdays는 일요일부터 이레의 짧은 요일이다 */
    data class Month(val title: String, val subtitle: String, val weekdays: List<String>, val leadingBlanks: Int, val days: List<Cell>)

    data class Letter(val date: String, val body: String, val sign: String)

    /** slots는 from 순서이고 첫 칸은 0시다 */
    data class Yard(
        val met: String,
        val metLong: String,
        val postmark: String,
        val head: WidgetHeadWear?,
        val neck: WidgetNeckWear?,
        val theme: WidgetYardTheme?,
        val slots: List<Slot>,
    ) {
        /** 그 시(0~23)에 그리는 무대. 그 시보다 늦게 시작하는 칸은 고르지 않는다 */
        fun slot(hour: Int): Slot = slots.lastOrNull { it.from <= hour } ?: slots.first()
    }

    /** title에 줄바꿈이 있으면 중간 위젯은 두 줄로, 큰 위젯은 한 줄로 싣는다 */
    data class Slot(val from: Int, val sky: WidgetSky, val face: WidgetFace, val friends: List<WidgetFriend>, val tone: WidgetTone, val title: String)

    companion object {
        fun read(json: JSONObject): WidgetDay {
            val fumi = json.getJSONObject("fumi")
            val week = json.getJSONObject("week")
            val month = json.getJSONObject("month")
            val letter = json.getJSONObject("letter")
            val yard = json.getJSONObject("yard")
            return WidgetDay(
                date = LocalDate.parse(json.getString("date")),
                fumi = Fumi(
                    state = enumValueOf(fumi.getString("state")),
                    stamp = enumValueOf(fumi.getString("stamp")),
                    met = fumi.getString("met"),
                    status = fumi.getString("status"),
                    bubble = fumi.getString("bubble"),
                    // 모르는 무늬(앱이 더 새 판)는 집중 우표로 그린다
                    band = fumi.getJSONArray("band").strings().map { name -> WidgetPattern.entries.firstOrNull { it.name == name } ?: WidgetPattern.focus },
                ),
                week = Week(week.getString("title"), week.getString("subtitle"), week.getJSONArray("days").objects().map(::cell)),
                month = Month(
                    title = month.getString("title"),
                    subtitle = month.getString("subtitle"),
                    weekdays = month.getJSONArray("weekdays").strings(),
                    leadingBlanks = month.getInt("leadingBlanks"),
                    days = month.getJSONArray("days").objects().map(::cell),
                ),
                letter = Letter(letter.getString("date"), letter.getString("body"), letter.getString("sign")),
                yard = Yard(
                    met = yard.getString("met"),
                    metLong = yard.getString("metLong"),
                    postmark = yard.getString("postmark"),
                    head = yard.textOrNull("head")?.let { enumValueOf<WidgetHeadWear>(it) },
                    neck = yard.textOrNull("neck")?.let { enumValueOf<WidgetNeckWear>(it) },
                    theme = yard.textOrNull("theme")?.let { enumValueOf<WidgetYardTheme>(it) },
                    slots = yard.getJSONArray("slots").objects().map(::slot).also { require(it.isNotEmpty()) },
                ),
            )
        }

        private fun cell(json: JSONObject) = Cell(json.getInt("day"), json.getString("weekday"), enumValueOf(json.getString("stamp")), json.getBoolean("today"))

        private fun slot(json: JSONObject) = Slot(
            from = json.getInt("from"),
            sky = enumValueOf(json.getString("sky")),
            face = enumValueOf(json.getString("face")),
            friends = json.getJSONArray("friends").strings().map { enumValueOf<WidgetFriend>(it) },
            tone = enumValueOf(json.getString("tone")),
            title = json.getString("title"),
        )
    }
}

private fun JSONObject.textOrNull(key: String): String? = if (isNull(key)) null else getString(key)

private fun JSONArray.strings(): List<String> = List(length()) { getString(it) }

private fun JSONArray.objects(): List<JSONObject> = List(length()) { getJSONObject(it) }
