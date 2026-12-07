import { isAppBuild } from "../buildTarget";

/**
 * 이 빌드가 Pro를 미리 보여 주는가(잠긴 우표첩 칸, 열린 칸 수, 가격 자리 한 줄, 앱 소식 공지).
 * 웹은 결제 없이 진열만 한다. 첫 앱 빌드는 결제가 없어 아직 살 수 없는 것을 보이지 않는다(ADR 0018)
 */
export const showsProPreview = !isAppBuild;
