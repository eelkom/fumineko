import type { DomainDeps, LocalDate } from "@fumineko/domain";
import type { WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { TodayScreen } from "./TodayScreen";

let n = 0;
export const clockAt = (d: Date, random = 0.9): DomainDeps => ({ now: () => d, random: () => random, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });

/** random은 무늬 뽑기에 쓰인다. 0.9면 보통, 0.1이면 레어, 0.01이면 에픽 */
export function renderToday(repo: WebRepository, now: Date, random = 0.9, initialFocusDate?: LocalDate) {
  const store = createAppStore(repo, clockAt(now, random));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <TodayScreen initialFocusDate={initialFocusDate} />
    </AppStoreProvider>,
  );
  return store;
}
