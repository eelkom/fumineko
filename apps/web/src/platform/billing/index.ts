import { isAppBuild } from "../buildTarget";

/**
 * 이 빌드가 Pro를 미리 보여 주는가(잠긴 우표첩 칸, 열린 칸 수, 가격 자리 한 줄, 앱 소식 공지).
 * 웹은 결제 없이 진열만 한다. 앱 빌드는 결제 화면이 생기기 전까지 살 수 없는 것을 보이지 않는다.
 * 단골 결제(상품, 구매, 복원, 단골 여부)는 `./service`의 BillingService로 묻는다
 */
export const showsProPreview = !isAppBuild;
