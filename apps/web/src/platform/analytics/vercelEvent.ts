/** 남기는 검색어. 유입 채널과 소재를 읽는 UTM만 둔다 */
const isKept = (name: string) => name.startsWith("utm_");

/** 쪽지 공유 링크의 쪽지 번호 자리. 언어 다음 n 다음 한 칸 */
const NOTE_PATH = /^(\/[^/]+\/n\/)[^/]+/;

/**
 * Vercel 방문 통계로 보낼 주소. 검색어는 utm_*만 남기고 해시는 뗀다(로그인 코드 같은 값이 나가지 않게).
 * 쪽지 공유 링크의 번호는 [id]로 묶어 링크마다 따로 쌓이지 않게 한다
 */
export function toReportedUrl(href: string): string {
  const url = new URL(href);
  const kept = [...url.searchParams].filter(([name]) => isKept(name));
  url.search = new URLSearchParams(kept).toString();
  url.hash = "";
  url.pathname = url.pathname.replace(NOTE_PATH, "$1[id]");
  return url.toString();
}

export interface VercelGate {
  /** 내 기기 표시가 있는가 */
  isInternal: () => boolean;
  /** 브라우저가 추적 거부 신호를 보내는가 */
  hasGpc: () => boolean;
}

/** Vercel이 보내기 직전에 부른다. 내 기기나 GPC면 버리고(null), 아니면 주소를 다듬어 돌려준다 */
export function toReportableEvent<E extends { url: string }>(event: E, gate: VercelGate): E | null {
  if (gate.isInternal() || gate.hasGpc()) return null;
  return { ...event, url: toReportedUrl(event.url) };
}
