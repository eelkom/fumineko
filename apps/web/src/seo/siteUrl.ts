/** 공개 주소가 없는 개발·테스트 빌드의 주소 */
const LOCAL_ORIGIN = "http://localhost:3000";

/**
 * 사이트 주소(origin). 공개할 배포만 `NEXT_PUBLIC_SITE_URL`을 넣는다.
 * 빌드 때 값이 들어가도록 이름을 그대로 읽는다(`process.env[name]`으로 읽으면 비어 버린다).
 */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) return LOCAL_ORIGIN;
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`NEXT_PUBLIC_SITE_URL은 http(s) 주소여야 한다: ${raw}`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`NEXT_PUBLIC_SITE_URL에는 경로 없이 origin만 넣는다: ${raw}`);
  return url.origin;
}

/** 공개 주소가 정해진 배포인가. 아니면 검색에 내지 않는다 */
export const isSiteConfigured = (): boolean => Boolean(process.env.NEXT_PUBLIC_SITE_URL);
