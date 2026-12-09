import { isAppBuild } from "./buildTarget";

/**
 * 친구에게 건네는 링크의 주소(origin). 웹은 그 페이지를 연 주소(미리보기 배포 포함)를 쓴다.
 * 앱은 앱 안에 담은 화면을 열어 지금 주소가 앱 밖에서 열리지 않으므로, 앱 빌드 명령이 넣은 공개 웹 주소(NEXT_PUBLIC_SITE_URL)를 쓴다.
 * 빌드 때 값이 들어가도록 이름을 그대로 읽는다
 */
export function shareOrigin(): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return isAppBuild && site ? new URL(site).origin : window.location.origin;
}
