import { messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MyPage } from "./MyPage";
import { SettingsScreen } from "./SettingsScreen";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
// 앱(Capacitor) 빌드의 화면
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));

afterEach(cleanup);

const BROWSER = /브라우저|browser|ブラウザ/i;

function renderGuest(screenNode: React.ReactNode, sync?: { unavailable: true }) {
  const repo = createMemoryRepository();
  const store = createAppStore(repo, clockAt(new Date(2026, 11, 9, 21)));
  const fake = fakeSync(store, repo, null);
  if (sync?.unavailable) fake.sync.setState({ status: "unavailable" });
  renderWithIntl(
    <AppStoreProvider store={store} sync={fake.sync}>
      {screenNode}
    </AppStoreProvider>,
  );
}

describe("앱에서 로그인하지 않은 사람의 기록 위치 안내", () => {
  it("AC-1 후미 탭 한 줄은 기록이 이 기기에만 있다고 알린다", async () => {
    renderGuest(<MyPage />);
    const line = await screen.findByText("기록이 이 기기에만 있어요");
    expect(line.textContent).not.toMatch(BROWSER);
  });

  it("AC-1 설정 계정 칸은 기록이 이 기기에만 저장된다고 알린다", async () => {
    renderGuest(<SettingsScreen />);
    const section = await screen.findByRole("region", { name: "계정" });
    expect(within(section).getByText(/이 기기에만 저장돼요/)).toBeTruthy();
    expect(section.textContent).not.toMatch(BROWSER);
  });

  it("AC-3 로그인을 쓸 수 없을 때도 계정 칸은 브라우저를 말하지 않는다", async () => {
    renderGuest(<SettingsScreen />, { unavailable: true });
    const section = await screen.findByRole("region", { name: "계정" });
    expect(within(section).getByText(/이 기기에만 저장돼요/)).toBeTruthy();
    expect(section.textContent).not.toMatch(BROWSER);
  });

  it("AC-3 앱 문구는 세 언어 모두 브라우저를 말하지 않는다", () => {
    for (const m of [messages.ko, messages.en, messages.ja]) {
      for (const text of [m.me.guestLineApp, m.account.me.guestApp, m.app.deviceOnly]) {
        expect(text).toEqual(expect.any(String));
        expect(text).not.toMatch(BROWSER);
      }
    }
  });
});
