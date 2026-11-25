import type { WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/features/today/testUtils";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MyPage } from "./MyPage";

/** 저장소를 주입한 마이페이지. random은 무늬 뽑기에 쓰인다 */
export function renderMe(repo: WebRepository, now: Date) {
  const store = createAppStore(repo, clockAt(now));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <MyPage />
    </AppStoreProvider>,
  );
  return store;
}
