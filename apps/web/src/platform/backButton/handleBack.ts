import { APP_TABS, isAppTab, screenPathOf } from "@/shared/lib/appPaths";

/** 뒤로 가기를 다룬 뒤 남은 일. `handled`는 창을 닫거나 머리의 뒤로를 눌러 끝난 것, `home`은 오늘 화면으로 가기, `leave`는 앱을 뒤로 물리기다 */
export type BackRest = "handled" | "home" | "leave";

/** 맨 위에 열린 창. 모달이 열리면 그 아래는 누를 수 없어, 화면 가운데를 누르면 닿는 창이 맨 위다 */
function topDialog(): HTMLDialogElement | null {
  const atCenter = document.elementFromPoint?.(window.innerWidth / 2, window.innerHeight / 2)?.closest<HTMLDialogElement>("dialog[open]");
  const lastInDocument = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);
  return atCenter ?? lastInDocument ?? null;
}

/**
 * Android의 뒤로 가기 한 번. 열린 창이 있으면 맨 위 창 하나만 Esc와 같은 길(`cancel`)로 닫는다. 그것을 막는 창은 닫을 수 없는 창이라 그대로 둔다.
 * 창이 없으면 안쪽 화면은 머리의 뒤로를 누르고, 탭과 머리가 없는 화면은 오늘로, 오늘 화면에서는 앱을 뒤로 물린다
 */
export function handleBack(pathname: string): BackRest {
  const dialog = topDialog();
  if (dialog) {
    if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
    return "handled";
  }
  const path = screenPathOf(pathname);
  if (path === APP_TABS[0]) return "leave";
  const back = isAppTab(path) ? null : document.querySelector<HTMLAnchorElement>("a[data-back]");
  if (!back) return "home";
  back.click();
  return "handled";
}
