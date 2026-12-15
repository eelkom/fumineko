import { act } from "@testing-library/react";
import type { WebRepository } from "@/platform/storage";
import { createAppStore, type AppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import type { SyncController } from "@/store/syncController";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { TodayScreen } from "./TodayScreen";

export function renderToday(repo: WebRepository, now: Date, makeSync?: (store: AppStore) => SyncController) {
  const store = createAppStore(repo, clockAt(now));
  const sync = makeSync?.(store) ?? null;
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <TodayScreen />
    </AppStoreProvider>,
  );
  return store;
}

/** 늦게 받는 안내 줄(LazyNoticeLines)이 왔다면 그려질 때까지 기다린다. 안내가 오지 않았다고 단언하기 전에 부른다 */
export async function noticeLinesSettled() {
  await act(async () => {
    await import("./noticeLines");
    await new Promise((done) => setTimeout(done, 0));
  });
}
