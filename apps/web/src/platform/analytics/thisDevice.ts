import { recall, remember } from "@/platform/deviceMemory";
import { createInternalDevice, withoutInternalParam } from "./internalDevice";

/**
 * 이 브라우저의 내 기기 표시. PostHog와 Vercel 방문 통계가 한 벌을 함께 읽는다.
 * 주소의 ?internal=1|0은 이 모듈을 불러올 때(첫 이벤트보다 먼저) 반영하고, 주소에서는 하이드레이션 뒤에 뗀다
 */
export const thisDevice = createInternalDevice({ recall, remember });

if (typeof window !== "undefined") thisDevice.applyParam(window.location.search);

/**
 * 주소에서 internal 값을 뗀다. 라우터는 하이드레이션하며 서버 주소를 다시 쓰고, 바깥 replaceState를 따라가는 장치를
 * 부모의 효과에서 건다. 그래서 마운트 효과에서 부르면 다음 차례(그 효과들이 끝난 뒤)에 떼고, 라우터의 주소도 함께 맞도록
 * 라우터 상태 없이(null) 넘긴다. 돌려주는 함수로 취소한다
 */
export function dropInternalParamAfterHydration(): () => void {
  const timer = setTimeout(() => {
    const cleaned = withoutInternalParam(window.location.href);
    if (cleaned) window.history.replaceState(null, "", cleaned);
  }, 0);
  return () => clearTimeout(timer);
}
