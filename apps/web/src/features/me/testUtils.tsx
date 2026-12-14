import type { ReactNode } from "react";
import type { WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MyPage } from "./MyPage";
import { clockAt } from "@/test/clock";

/** 저장소를 주입한 마이페이지. children은 라우트가 머리 아래에 끼우는 내용(후미네 마당) 자리다 */
export function renderMe(repo: WebRepository, now: Date, children?: ReactNode) {
  const store = createAppStore(repo, clockAt(now));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <MyPage>{children}</MyPage>
    </AppStoreProvider>,
  );
  return store;
}
