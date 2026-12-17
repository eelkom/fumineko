// pnpm gen이 packages/contracts의 widget 계약에서 만든다. 손으로 고치지 않는다.
package com.fumineko.app.generated

/** 앱과 위젯이 주고받는 JSON 한 벌의 파일 이름과 모양 버전 */
object WidgetContract {
    const val FILE_NAME = "widget.json"
    const val VERSION = 3
}

/** 우표 종류. 기분 우표, 달 우표, 빈 우표 틀, 우표 없이 날짜만 */
@Suppress("EnumEntryName")
enum class WidgetStamp { mood1, mood2, mood3, mood4, mood5, rest, frame, blank }

/** 허리 우표 무늬. mood는 기분 무늬의 기분(1~5), epic은 바탕색 없이 그림만 있는 특별 무늬 */
@Suppress("EnumEntryName")
enum class WidgetPattern(val mood: Int? = null, val epic: Boolean = false) {
    ribbon,
    zigzag,
    wave(mood = 1),
    dots(mood = 2),
    stripe(mood = 3),
    knit(mood = 4),
    hearts(mood = 5),
    galaxy(epic = true),
    rainbow(epic = true),
    gold(epic = true),
    ;

    companion object {
        val gift = ribbon
        val focus = zigzag
    }
}

/** 마당 위젯 무대의 하늘(시간대) */
@Suppress("EnumEntryName")
enum class WidgetSky { morning, day, evening, night }

/** 마당 위젯 후미 표정. 그림 이름은 yard-fumi-<표정> */
@Suppress("EnumEntryName")
enum class WidgetFace { base, hard, meh, okay, good, great, reply, rest, sleep }

/** 마당에 놀러 오는 친구. 그림 이름은 yard-friend-<친구> */
@Suppress("EnumEntryName")
enum class WidgetFriend { soba, pote, yuzu }

/** 마당 위젯 캡션 우표 색 */
@Suppress("EnumEntryName")
enum class WidgetTone { yellow, winter, night, blossom }

/** 짧은 후미가 머리에 쓰는 것. 그림 이름은 yard-wear-<옷> */
@Suppress("EnumEntryName")
enum class WidgetHeadWear { hat, beret, nightcap, pin, ribbon }

/** 짧은 후미가 목에 두르는 것 */
@Suppress("EnumEntryName")
enum class WidgetNeckWear { scarf, greenScarf }

/** 마당 테마. 그림 이름은 yard-theme-<테마> */
@Suppress("EnumEntryName")
enum class WidgetYardTheme { snow, blossom }
