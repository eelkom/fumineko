package com.fumineko.app.appicon

/** 앱 화면이 가려진 순간의 모습. busy는 보내지 않은 기록이나 열어 둔 창이 있는가다 */
data class Leaving(val byUser: Boolean, val openedOther: Boolean, val screenOn: Boolean, val alone: Boolean, val busy: Boolean)

/** 아이콘을 바꾸면 시스템이 앱을 닫는다. 사람이 앱을 나갔고, 닫혀도 잃을 것이 없을 때만 바꾼다 */
fun mayChangeIcon(now: Leaving): Boolean = now.byUser && !now.openedOther && now.screenOn && now.alone && !now.busy

/** 고른 기분 우표(새 기록과 고치기)나 열린 창이 있는지 웹 화면에 묻는 말. 쓰던 글은 화면에만 있어 앱이 닫히면 사라진다 */
const val BUSY_SCRIPT = """document.querySelector('input[name="mood"]:checked, [role="dialog"], dialog[open]') !== null"""
