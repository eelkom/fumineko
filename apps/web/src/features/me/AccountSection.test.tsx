import { createEntry } from "@fumineko/domain";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { messages } from "@fumineko/i18n";
import { NextIntlClientProvider } from "next-intl";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { fakeSync } from "@/test/fakeSync";
import { AccountDialogs } from "@/features/account/AccountDialogs";
import { maskEmail } from "./AccountSection";
import { SettingsScreen } from "./SettingsScreen";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me/settings" }));

const now = new Date(2026, 10, 27, 21);
afterEach(cleanup);

async function renderSignedIn(signedIn = true, options: Parameters<typeof fakeSync>[3] = {}) {
  const repo = createMemoryRepository({ entries: [createEntry(clockAt(now), { mood: 3 })] });
  const store = createAppStore(repo, clockAt(now));
  const { sync, calls } = fakeSync(store, repo, signedIn ? { id: "u1", email: "fumi@example.com" } : null, options);
  if (signedIn) sync.setState({ status: "synced", signedIn: true, email: "fumi@example.com", syncedAt: "2026-11-27T12:05:00.000Z" });
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <SettingsScreen />
      <AccountDialogs />
    </AppStoreProvider>,
  );
  const section = await screen.findByRole("region", { name: "계정" });
  return { repo, sync, calls, section, user: userEvent.setup() };
}

describe("설정 AC-4 계정 묶음", () => {
  it("이메일은 앞 두 글자와 도메인만 보인다", () => {
    expect(maskEmail("fumi@example.com")).toBe("fu***@example.com");
    expect(maskEmail("a@b.co")).toBe("a***@b.co");
  });

  it("AC-4 로그인하지 않았으면 이 브라우저에만 있다는 안내와 Google 로그인이 있다", async () => {
    const { section, user, calls } = await renderSignedIn(false);
    expect(within(section).getByText(/이 브라우저에만 저장돼요/)).toBeTruthy();
    await user.click(within(section).getByRole("button", { name: "Google로 로그인" }));
    await vi.waitFor(() => expect(calls.signIn).toHaveLength(1));
  });

  it("AC-4 로그인했으면 Google 계정(이메일 일부)과 맞춘 시각, 로그아웃과 회원탈퇴, 회원탈퇴 안내 링크가 있다", async () => {
    const { section } = await renderSignedIn();
    const google = within(section).getAllByRole("listitem")[0]!;
    expect(within(google).getByText("Google 계정")).toBeTruthy();
    expect(within(google).getByText("fu***@example.com")).toBeTruthy();
    expect(within(section).getByRole("status").textContent).toMatch(/기록을 맞췄어요/);
    expect(within(section).queryByText(/fumi@example.com/)).toBeNull();
    expect(within(section).getByRole("button", { name: "로그아웃" })).toBeTruthy();
    expect(within(section).getByRole("button", { name: "회원탈퇴" })).toBeTruthy();
    expect(within(section).getByRole("link", { name: "회원탈퇴 안내" })).toHaveProperty("pathname", "/ko/account/delete");
  });

  it("AC-3 회원탈퇴는 확인 창에서 기기 기록을 남길지 고르고, 남기지 않으면 기기 기록도 사라진다", async () => {
    const { section, user, repo, calls, sync } = await renderSignedIn();
    await user.click(within(section).getByRole("button", { name: "회원탈퇴" }));
    expect(calls.deleteAccount).toBe(0);
    const dialog = await screen.findByRole("dialog", { name: "회원탈퇴할까요?" });
    const keep = within(dialog).getByRole("checkbox", { name: "이 기기의 기록은 남기기" }) as HTMLInputElement;
    expect(keep.checked).toBe(true);
    await user.click(keep);
    await user.click(within(dialog).getByRole("button", { name: "회원탈퇴" }));
    await vi.waitFor(() => expect(calls.deleteAccount).toBe(1));
    await vi.waitFor(() => expect(sync.getState().status).toBe("guest"));
    expect(await repo.entries.getAll()).toEqual([]);
  });

  it("AC-2 회원탈퇴 확인 창은 안전한 쪽(취소)이 위에 있는 주 버튼이고, 취소하면 아무것도 지우지 않는다", async () => {
    const { section, user, calls } = await renderSignedIn();
    await user.click(within(section).getByRole("button", { name: "회원탈퇴" }));
    const dialog = await screen.findByRole("dialog", { name: "회원탈퇴할까요?" });
    const buttons = within(dialog).getAllByRole("button");
    expect(buttons.map((b) => [b.textContent, b.className])).toEqual([
      ["취소", "primary"],
      ["회원탈퇴", "secondary"],
    ]);
    await user.click(buttons[0]!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.deleteAccount).toBe(0);
  });

  it("AC-1 로그아웃은 묻지 않고 바로 하고, 기기 기록은 그대로다", async () => {
    const { section, user, repo, calls } = await renderSignedIn();
    await user.click(within(section).getByRole("button", { name: "로그아웃" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/기록 지우고/)).toBeNull();
    await vi.waitFor(() => expect(calls.signOut).toBe(1));
    expect((await repo.entries.getAll()).length).toBe(1);
    expect(await screen.findByRole("button", { name: "Google로 로그인" })).toBeTruthy();
  });

  it("AC-2 로그아웃이 되지 않아 로그인 상태가 남으면 계정 칸에 한 줄로 알린다", async () => {
    const { section, user, sync } = await renderSignedIn();
    sync.setState({ signOut: async () => Promise.reject(new Error("offline")) });
    await user.click(within(section).getByRole("button", { name: "로그아웃" }));
    expect((await within(section).findByRole("alert")).textContent).toBe("로그아웃하지 못했어요. 잠시 뒤 다시 해 주세요.");
  });

  it("AC-2 서버에 로그아웃을 알리지 못해도(오프라인) 이 기기에서는 로그아웃되고 기록은 그대로다", async () => {
    const { section, user, repo } = await renderSignedIn(true, { signOutFails: true });
    await user.click(within(section).getByRole("button", { name: "로그아웃" }));
    expect(await screen.findByRole("button", { name: "Google로 로그인" })).toBeTruthy();
    expect((await repo.entries.getAll()).length).toBe(1);
  });

  it("AC-4 맨 아래 약관과 정책 묶음에서 이용약관, 개인정보처리방침, 오픈소스 라이선스로 간다", async () => {
    await renderSignedIn();
    const policies = screen.getByRole("region", { name: "약관과 정책" });
    const links = within(policies).getAllByRole("link");
    expect(links.map((a) => [a.textContent, (a as HTMLAnchorElement).pathname])).toEqual([
      ["이용약관", "/ko/terms"],
      ["개인정보처리방침", "/ko/privacy"],
      ["오픈소스 라이선스", "/ko/licenses"],
    ]);
    expect(screen.getByRole("region", { name: "언어" }).compareDocumentPosition(policies) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("동기화에 실패하면 기록이 기기에 있다고 알리고 다시 맞추기가 있다", async () => {
    const { section, sync } = await renderSignedIn();
    sync.setState({ status: "failed" });
    expect(await within(section).findByText("기록을 맞추지 못했어요. 기록은 이 기기에 그대로 있어요.")).toBeTruthy();
    expect(within(section).getByRole("button", { name: "다시 맞추기" })).toBeTruthy();
  });
});

describe("로그인 뒤 고르기", () => {
  it("AC-4 계정이 비어 있으면 올릴지 묻고, 올리지 않으면 로그아웃하고 기기 기록은 그대로다", async () => {
    const { sync, user, calls, repo } = await renderSignedIn();
    sync.setState({ status: "needs_consent" });
    const dialog = await screen.findByRole("dialog", { name: "기록을 계정에 올릴까요?" });
    expect(dialog.textContent).toContain("예시 기록은 올리지 않아요");
    await user.click(within(dialog).getByRole("button", { name: "올리지 않고 로그아웃" }));
    await vi.waitFor(() => expect(calls.signOut).toBe(1));
    expect((await repo.entries.getAll()).length).toBe(1);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("#626 AC-8 앞 계정에 올라가지 않은 기록이 있으면 무엇을 잃는지와 남기는 방법을 알리고 고르게 한다", async () => {
    const { sync } = await renderSignedIn();
    sync.setState({ status: "other_account" });
    const dialog = await screen.findByRole("dialog", { name: "이 기기에만 있는 기록이 사라질 수 있어요" });
    expect(dialog.textContent).toContain("지우면 되돌릴 수 없어요");
    expect(dialog.textContent).toContain("전에 쓰던 계정으로 다시 로그인");
    expect(within(dialog).getByRole("button", { name: "지우고 이 계정으로 시작하기" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "지우지 않고 로그아웃" })).toBeTruthy();
  });

  it("AC-4 동의 창은 Esc로 닫히지 않고 로그아웃도 하지 않는다(버튼으로만 고른다)", async () => {
    const { sync, calls } = await renderSignedIn();
    sync.setState({ status: "needs_consent" });
    const dialog = await screen.findByRole("dialog", { name: "기록을 계정에 올릴까요?" });
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(dialog, cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(calls.signOut).toBe(0);
  });
});

describe("맞춘 시각", () => {
  it("AC-3 서버가 넘긴 시간대(UTC)가 아니라 보는 기기의 시간대로 보인다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clockAt(now));
    const { sync } = fakeSync(store, repo, { id: "u1", email: "fumi@example.com" });
    sync.setState({ status: "synced", signedIn: true, email: "fumi@example.com", syncedAt: "2026-11-27T11:48:00.000Z" });
    render(
      <NextIntlClientProvider locale="ko" messages={messages.ko} timeZone="UTC">
        <AppStoreProvider store={store} sync={sync}>
          <SettingsScreen />
        </AppStoreProvider>
      </NextIntlClientProvider>,
    );
    const section = await screen.findByRole("region", { name: "계정" });
    // 테스트는 한국 시간으로 돈다(vitest.config). UTC로 쓰면 오전 11:48이다
    expect(within(section).getByRole("status").textContent).toContain("오후 8:48");
  });
});

