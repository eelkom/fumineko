import type { DomainDeps } from "@nobinobi/domain";
import type { WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { TodayScreen } from "./TodayScreen";

let n = 0;
export const clockAt = (d: Date): DomainDeps => ({ now: () => d, random: () => 0.9, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });

export function renderToday(repo: WebRepository, now: Date) {
  const store = createAppStore(repo, clockAt(now));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <TodayScreen />
    </AppStoreProvider>,
  );
  return store;
}
