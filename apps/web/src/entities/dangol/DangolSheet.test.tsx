import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import type { AuthUser } from "@/platform/supabase/types";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";
import { axeViolations } from "@/test/axe";
import { DangolSheet } from "./DangolSheet";

afterEach(cleanup);
const STORE = "https://apps.apple.com/app/id6740000000";

async function open({ user = null, appStore = STORE }: { user?: AuthUser | null; appStore?: string | null } = {}) {
  const repo = createMemoryRepository();
  const store = createAppStore(repo, clockAt(new Date(2026, 11, 13, 13)));
  const { sync, calls } = fakeSync(store, repo, user);
  if (user) sync.setState({ status: "synced", signedIn: true, email: user.email, method: user.method });
  const onClose = vi.fn();
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <DangolSheet onClose={onClose} appStore={appStore} />
    </AppStoreProvider>,
  );
  return { dialog: await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" }), calls, onClose };
}

describe("단골은 앱에서 열려요 시트", () => {
  it("AC-7 로그인 전에는 기록을 계정에 올려 두는 Google 로그인과 앱 받기를 차례로 보이고 가격은 없다", async () => {
    const { dialog, calls } = await open();
    expect(dialog.textContent).toContain("같은 계정으로 로그인하면 지금까지의 기록이 그대로 이어져요.");
    const steps = within(dialog).getAllByRole("listitem").map((li) => li.textContent);
    expect(steps).toEqual(["기록을 계정에 올려 두기Google로 로그인", "앱 받기App Store에서 받기"]);
    expect(within(dialog).getByRole("link", { name: "App Store에서 받기" }).getAttribute("href")).toBe(STORE);
    expect(dialog.textContent).not.toMatch(/원|₩|\$|¥/);
    await userEvent.click(within(dialog).getByRole("button", { name: "Google로 로그인" }));
    await vi.waitFor(() => expect(calls.signIn).toEqual([{ method: "google", to: location.href }]));
  });

  it("AC-7 로그인한 사람에게는 앱 받기만 보인다", async () => {
    const { dialog } = await open({ user: { id: "u1", email: "a@example.com", method: "google" } });
    await vi.waitFor(() => expect(within(dialog).queryByRole("button", { name: "Google로 로그인" })).toBeNull());
    expect(within(dialog).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["앱 받기App Store에서 받기"]);
  });

  it("앱 ID가 아직 없으면 앱 받기 단계를 숨기고, 닫기를 누르면 닫힌다", async () => {
    const { dialog, onClose } = await open({ appStore: null });
    expect(within(dialog).queryByRole("link")).toBeNull();
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole("button", { name: "닫기" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("AC-7 컴퓨터에서는 앱 받기 버튼 대신 App Store로 가는 QR 코드를 보인다", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("pointer: fine"), media: q, addEventListener() {}, removeEventListener() {} }));
    try {
      const { dialog } = await open();
      expect(within(dialog).queryByRole("link", { name: "App Store에서 받기" })).toBeNull();
      expect(within(dialog).getByRole("img", { name: "App Store로 가는 QR 코드" })).toBeTruthy();
      expect(dialog.textContent).toContain("휴대폰 카메라로 비추면 App Store가 열려요.");
      expect(await axeViolations(document.body)).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
