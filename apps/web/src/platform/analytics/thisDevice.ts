import { recall, remember } from "@/platform/deviceMemory";
import { createInternalDevice, withoutInternalParam } from "./internalDevice";

/**
 * 이 브라우저의 내 기기 표시. PostHog와 Vercel 방문 통계가 한 벌을 함께 읽는다.
 * 처음 불러올 때 주소의 ?internal=1|0을 반영하고 주소에서 뗀다
 */
export const thisDevice = createInternalDevice({ recall, remember });

if (typeof window !== "undefined") {
  thisDevice.applyParam(window.location.search);
  const cleaned = withoutInternalParam(window.location.href);
  if (cleaned) window.history.replaceState(window.history.state, "", cleaned);
}
