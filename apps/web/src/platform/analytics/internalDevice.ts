/** 내 기기 표시를 두는 이 기기의 기억 키 */
export const INTERNAL_KEY = "analytics-internal";

/** 주소 검색어의 이름. 1이면 켜고 0이면 끈다 */
const PARAM = "internal";

export interface DeviceMemory {
  recall(key: string): string | null;
  remember(key: string, value: string): void;
}

/** 주소에서 내 기기 값만 뗀 주소. 값이 없으면 null(바꿀 것이 없다). 링크를 그대로 나눠도 받은 사람이 빠지지 않게 한다 */
export function withoutInternalParam(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has(PARAM)) return null;
  url.searchParams.delete(PARAM);
  return url.pathname + url.search + url.hash;
}

/**
 * 운영자 본인의 기기를 분석에서 빼는 표시. 웹 앱 주소에 ?internal=1을 붙여 한 번 열면 켜지고 ?internal=0이면 꺼진다.
 * 표시는 이 기기에만 두고 어디로도 보내지 않는다. 기기에 기억하지 못해도 그 페이지 안에서는 지킨다.
 */
export function createInternalDevice(memory: DeviceMemory) {
  /** 이 페이지에서 정한 값. 기기가 기억하지 못할 때만 쓴다 */
  let pageChoice: boolean | null = null;
  const set = (on: boolean) => {
    pageChoice = on;
    memory.remember(INTERNAL_KEY, on ? "1" : "0");
  };
  return {
    /** 주소 검색어를 읽어 표시를 켜거나 끈다. 1과 0 밖의 값은 무시한다 */
    applyParam(search: string): void {
      const value = new URLSearchParams(search).get(PARAM);
      if (value === "1") set(true);
      else if (value === "0") set(false);
    },
    /** 운영자 계정으로 로그인했을 때 켠다. ?internal=0으로 직접 끈 브라우저는 그대로 둔다 */
    markByAccount(): void {
      if (memory.recall(INTERNAL_KEY) !== "0" && pageChoice !== false) set(true);
    },
    /** 다른 탭에서 바꾼 것도 따르도록 부를 때마다 기기의 기억을 먼저 본다 */
    isInternal(): boolean {
      const remembered = memory.recall(INTERNAL_KEY);
      return remembered === null ? pageChoice === true : remembered === "1";
    },
  };
}
