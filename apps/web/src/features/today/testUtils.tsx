import type { LocalDate } from "@fumineko/domain";
import type { WebRepository } from "@/platform/storage";
import { createAppStore, type AppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import type { SyncController } from "@/store/syncController";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { TodayScreen } from "./TodayScreen";


export function renderToday(repo: WebRepository, now: Date, initialFocusDate?: LocalDate, makeSync?: (store: AppStore) => SyncController) {
  const store = createAppStore(repo, clockAt(now));
  const sync = makeSync?.(store) ?? null;
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <TodayScreen initialFocusDate={initialFocusDate} />
    </AppStoreProvider>,
  );
  return store;
}
