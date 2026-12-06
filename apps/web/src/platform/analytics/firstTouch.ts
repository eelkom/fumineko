import { parseFirstTouch, type FirstTouch } from "@fumineko/analytics";
import { recall, remember } from "@/platform/deviceMemory";
import type { Utm } from "./utm";

const KEY = "first-touch";

interface Memory {
  recall(key: string): string | null;
  remember(key: string, value: string): void;
}

export interface FirstTouchMemory {
  /** 남긴 처음 채널, 소재, 페이지. 없거나 목록 밖으로 고쳐 쓰였으면 null */
  load(): FirstTouch | null;
  /** 처음 연 페이지에서 정한 채널과 소재를 그 페이지와 함께 남긴다. 이미 남긴 값이 있으면 덮지 않는다 */
  keep(utm: Utm, page: FirstTouch["first_page"]): void;
}

/**
 * 그 브라우저가 처음 들어온 채널과 소재, 처음 연 페이지(앱 화면이거나 공유 쪽지 페이지). 기기 밖으로 나가는 식별자가 아니라 분석을 끄거나 로그아웃해도 지우지 않고,
 * PostHog로 보낼 때 목록 값인지 다시 확인해 모든 이벤트에 붙인다(index.ts)
 */
export function createFirstTouchMemory({ recall, remember }: Memory): FirstTouchMemory {
  const load = () => {
    const raw = recall(KEY);
    if (raw === null) return null;
    try {
      return parseFirstTouch(JSON.parse(raw));
    } catch {
      return null;
    }
  };
  return {
    load,
    keep(utm, page) {
      if (load()) return;
      remember(KEY, JSON.stringify({ first_channel: utm.channel, first_creative: utm.creative, first_page: page }));
    },
  };
}

export const firstTouch = createFirstTouchMemory({ recall, remember });
