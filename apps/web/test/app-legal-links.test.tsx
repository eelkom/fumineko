import { createEntry } from "@fumineko/domain";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { AccountDialogs } from "@/features/account/AccountDialogs";
import { LegalSheet } from "@/features/legal/LegalSheet";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app" }));
afterEach(cleanup);

const isChecked = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name }).checked;

it("앱 약관 링크 AC-2 첫 로그인 동의 창에서 약관과 처리방침을 열고 닫아도 체크한 것이 남는다", async () => {
  const now = new Date(2026, 10, 29, 21);
  const repo = createMemoryRepository({ entries: [createEntry(clockAt(now), { mood: 3 })] });
  const store = createAppStore(repo, clockAt(now));
  const { sync } = fakeSync(store, repo, { id: "u1", email: "fumi@example.com" }, { consented: false, restore: true });
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <AccountDialogs />
      <LegalSheet />
    </AppStoreProvider>,
  );
  await screen.findByRole("dialog", { name: "시작하기 전에 확인해 주세요" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("checkbox", { name: "만 14세 이상이에요" }));

  for (const [name, path] of [["이용약관", "/ko/terms"], ["개인정보처리방침", "/ko/privacy"]] as const) {
    fireEvent.click(screen.getByRole("link", { name }));
    const frame = screen.getByTitle<HTMLIFrameElement>(name);
    expect(new URL(frame.src).pathname).toBe(path);
    // 링크는 동의 체크 칸의 이름 안에 있지만 눌러도 체크되지 않는다
    expect(isChecked("이용약관에 동의해요")).toBe(false);
    act(() => void fireEvent(frame.closest("dialog")!, new Event("cancel", { cancelable: true })));
    expect(screen.queryByTitle(name)).toBeNull();
    expect(isChecked("만 14세 이상이에요")).toBe(true);
  }
});
