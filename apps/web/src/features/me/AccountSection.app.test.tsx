import { createEntry } from "@fumineko/domain";
import { OPERATOR } from "@fumineko/legal/operator";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import type { AuthUser } from "@/platform/supabase/types";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";
import { SettingsScreen } from "./SettingsScreen";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me/settings" }));
// 앱(Capacitor) 빌드의 화면
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));

const now = new Date(2026, 10, 27, 21);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function renderApp(user: AuthUser | null, lastMethod: "google" | "apple" | null = null) {
  const repo = createMemoryRepository({ entries: [createEntry(clockAt(now), { mood: 3 })] });
  const store = createAppStore(repo, clockAt(now));
  const { sync, calls } = fakeSync(store, repo, user);
  sync.setState({ lastMethod, ...(user && { status: "synced", signedIn: true, email: user.email, method: user.method }) });
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <SettingsScreen />
    </AppStoreProvider>,
  );
  const section = await screen.findByRole("region", { name: "계정" });
  return { calls, section, sync, user: userEvent.setup() };
}

describe("#373 앱 로그인", () => {
  it("AC-4 로그인 버튼은 수단을 말하지 않고, 누르면 Apple과 Google을 고르는 창에 이어진다는 안내와 지난번 수단이 보인다", async () => {
    const { section, user, calls } = await renderApp(null, "google");
    expect(within(section).queryByRole("button", { name: /Google/ })).toBeNull();
    await user.click(within(section).getByRole("button", { name: "로그인" }));
    const dialog = await screen.findByRole("dialog", { name: "어떤 계정으로 로그인할까요?" });
    expect(dialog.textContent).toContain("웹에서 쓰던 계정으로 로그인하면 기록이 이어져요.");
    expect(within(dialog).queryByRole("link")).toBeNull();
    const buttons = within(dialog).getAllByRole("button").map((b) => b.textContent);
    expect(buttons.slice(0, 2)).toEqual(["Apple로 계속하기", "Google로 계속하기지난번에 쓴 방법"]);
    await user.click(within(dialog).getByRole("button", { name: /Apple로 계속하기/ }));
    await vi.waitFor(() => expect(calls.signIn).toEqual([{ method: "apple", to: location.href }]));
  });

  it("AC-4 지난번 수단이 없으면 표시하지 않는다", async () => {
    const { section, user } = await renderApp(null);
    await user.click(within(section).getByRole("button", { name: "로그인" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByText("지난번에 쓴 방법")).toBeNull();
  });

  it("AC-5 Apple로 로그인했으면 Apple 계정과 이메일 일부를 보이고, 탈퇴 창은 Apple 확인을 한 번 더 거친다고 알린다", async () => {
    const { section, user } = await renderApp({ id: "u1", email: "fumi@privaterelay.appleid.com", method: "apple" });
    const row = within(section).getAllByRole("listitem")[0]!;
    expect(within(row).getByText("Apple 계정")).toBeTruthy();
    expect(within(row).getByText("fu***@privaterelay.appleid.com")).toBeTruthy();
    await user.click(within(section).getByRole("button", { name: "회원탈퇴" }));
    const dialog = await screen.findByRole("dialog", { name: "회원탈퇴할까요?" });
    expect(dialog.textContent).toContain("Apple 확인 창이 한 번 더 떠요");
  });

  it("AC-5 Google로 로그인했으면 Google 계정이고 Apple 안내는 없다", async () => {
    const { section, user } = await renderApp({ id: "u1", email: "fumi@example.com", method: "google" });
    expect(within(section).getByText("Google 계정")).toBeTruthy();
    await user.click(within(section).getByRole("button", { name: "회원탈퇴" }));
    const dialog = await screen.findByRole("dialog", { name: "회원탈퇴할까요?" });
    expect(dialog.textContent).not.toContain("Apple");
  });
});

describe("#625 Android 앱 로그인", () => {
  beforeEach(() => vi.stubGlobal("Capacitor", { getPlatform: () => "android" }));

  it("AC-1 AC-4 로그인 창에는 Google만 있고, Apple로 쓰던 기록을 메일로 옮기는 길을 알린다", async () => {
    const { section, user, calls } = await renderApp(null);
    await user.click(within(section).getByRole("button", { name: "로그인" }));
    const dialog = await screen.findByRole("dialog", { name: "어떤 계정으로 로그인할까요?" });
    expect(within(dialog).getAllByRole("button").map((b) => b.textContent)).toEqual(["Google로 계속하기", "닫기"]);
    expect(within(dialog).getByRole("link", { name: OPERATOR.contact }).getAttribute("href")).toBe(`mailto:${OPERATOR.contact}`);
    await user.click(within(dialog).getByRole("button", { name: "Google로 계속하기" }));
    await vi.waitFor(() => expect(calls.signIn).toEqual([{ method: "google", to: location.href }]));
  });

  it("AC-6 로그인이 실패하면 문구를 보이고 창은 남는다", async () => {
    const { section, user, sync } = await renderApp(null);
    sync.setState({ signIn: async () => Promise.reject(new Error("native login: google not configured")) });
    await user.click(within(section).getByRole("button", { name: "로그인" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Google로 계속하기" }));
    expect(await within(dialog).findByText("로그인하지 못했어요. 잠시 뒤 다시 해 주세요.")).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Google로 계속하기" })).toHaveProperty("disabled", false);
  });

  it("AC-5 Apple로 가입한 계정의 탈퇴 창은 Apple 확인 대신 연결을 직접 끊는 곳을 알린다", async () => {
    const { section, user } = await renderApp({ id: "u1", email: "fumi@example.com", method: "apple" });
    await user.click(within(section).getByRole("button", { name: "회원탈퇴" }));
    const dialog = await screen.findByRole("dialog", { name: "회원탈퇴할까요?" });
    expect(dialog.textContent).toContain("iPhone 설정의 Apple로 로그인 목록에서 끊을 수 있어요");
    expect(dialog.textContent).not.toContain("확인 창이 한 번 더");
  });
});
