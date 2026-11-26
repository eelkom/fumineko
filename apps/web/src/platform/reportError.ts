/**
 * 오류 보고의 단일 입구. 오류 수집 서비스(Sentry)는 웹 앱 공개 때 이 함수 안에서 켠다.
 * 화면은 이 함수만 부르므로 서비스가 바뀌어도 화면 코드는 그대로다.
 * 기록 본문과 캐릭터 이름은 넘기지 않는다(메시지와 digest만).
 */
export function reportError(error: Error & { digest?: string }): void {
  console.error("[nobinobi]", error.message, error.digest ?? "");
}
