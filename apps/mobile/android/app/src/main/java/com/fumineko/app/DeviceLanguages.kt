package com.fumineko.app

/**
 * 기기 언어 목록을 `window.fuminekoDeviceLanguages`로 넣는 스크립트. 앱 묶음의 첫 파일이 이 순서로 언어를 고른다.
 * 이름은 `apps/web/src/platform/appLocale.ts`의 `APP_DEVICE_LANGUAGES`다. 언어 태그는 영문자, 숫자, 붙임표뿐이라 그 밖의 글자는 뺀다
 */
fun deviceLanguagesScript(tags: List<String>): String {
    val list = tags.joinToString(",") { tag -> "\"${tag.filter { it.isLetterOrDigit() || it == '-' }}\"" }
    return "window.fuminekoDeviceLanguages = [$list];"
}
