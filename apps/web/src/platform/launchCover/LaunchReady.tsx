"use client";

import { useEffect } from "react";

/** 준비 신호의 이름. 앱의 iOS `LaunchCover.swift` `readyHandler`, Android `LaunchCover.kt` `READY_HANDLER`와 같다(테스트가 대조한다) */
export const LAUNCH_READY_HANDLER = "fuminekoLaunchReady";
/** 저장소를 읽는 동안의 로딩 뼈대(`AppStoreProvider`의 `Skeleton`) */
const SKELETON = 'div[aria-busy="true"]';

type Handlers = Record<string, { postMessage: (body: null) => void } | undefined>;
type NativeWindow = { webkit?: { messageHandlers?: Handlers } } & { [LAUNCH_READY_HANDLER]?: Handlers[string] };

/** iOS는 `webkit.messageHandlers`, Android는 `window`에 받는 쪽을 둔다. 받는 쪽이 없으면(브라우저로 연 앱 빌드) 아무 일도 하지 않는다 */
function postLaunchReady() {
  const native = window as NativeWindow;
  (native.webkit?.messageHandlers?.[LAUNCH_READY_HANDLER] ?? native[LAUNCH_READY_HANDLER])?.postMessage(null);
}

/**
 * 로딩 뼈대가 첫 화면이나 안내로 바뀌어 칠해지면 앱에 한 번 알려 시작 화면 덮개를 걷게 한다.
 * 첫 화면이 깨져 오류 안내가 나와도 알리도록 오류 화면보다 바깥인 언어 레이아웃에 둔다. 웹 빌드는 빈 모듈을 쓴다
 */
export function LaunchReady() {
  useEffect(() => {
    let frame = 0;
    const observer = new MutationObserver(check);
    function check() {
      if (document.querySelector(SKELETON)) return;
      observer.disconnect();
      // 첫 프레임은 칠하기 직전이다. 다음 프레임이면 이 화면이 이미 칠해져 있다
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(postLaunchReady);
      });
    }
    observer.observe(document.body, { childList: true, subtree: true });
    check();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
