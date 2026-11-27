import { createEntry } from "@fumineko/domain";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { messages } from "@fumineko/i18n";
import { NextIntlClientProvider } from "next-intl";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { fakeSync } from "@/test/fakeSync";
import { AccountDialogs } from "@/features/account/AccountDialogs";
import { maskEmail } from "./AccountSection";
import { MyPage } from "./MyPage";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));

const now = new Date(2026, 10, 27, 21);
afterEach(cleanup);

async function renderSignedIn(signedIn = true) {
  const repo = createMemoryRepository({ entries: [createEntry(clockAt(now), { mood: 3 })] });
  const store = createAppStore(repo, clockAt(now));
  const { sync, calls } = fakeSync(store, repo, signedIn ? { id: "u1", email: "fumi@example.com" } : null);
  if (signedIn) sync.setState({ status: "synced", signedIn: true, email: "fumi@example.com", syncedAt: "2026-11-27T12:05:00.000Z" });
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <MyPage />
      <AccountDialogs />
    </AppStoreProvider>,
  );
  const section = await screen.findByRole("region", { name: "기록 지키기" });
  return { repo, sync, calls, section, user: userEvent.setup() };
}

describe("기록 지키기", () => {
  it("이메일은 앞 두 글자와 도메인만 보인다", () => {
    expect(maskEmail("fumi@example.com")).toBe("fu***@example.com");
    expect(maskEmail("a@b.co")).toBe("a***@b.co");
  });

  it("AC-10 로그인하지 않았으면 이 브라우저에만 있다는 안내와 Google 로그인이 있다", async () => {
    const { section, user, calls } = await renderSignedIn(false);
    expect(within(section).getByText(/이 브라우저에만 저장돼요/)).toBeTruthy();
    await user.click(within(section).getByRole("button", { name: "Google로 로그인" }));
    await vi.waitFor(() => expect(calls.signInWithGoogle).toHaveLength(1));
  });

  it("AC-10 로그인했으면 이메일 일부와 맞춘 시각, 로그아웃과 계정 지우기가 있다", async () => {
    const { section } = await renderSignedIn();
    expect(within(section).getByText("fu***@example.com 계정으로 로그인했어요")).toBeTruthy();
    expect(within(section).getByRole("status").textContent).toMatch(/기록을 맞췄어요/);
    expect(within(section).queryByText(/fumi@example.com/)).toBeNull();
  });

  it("AC-7 계정을 지울 때 기기 기록을 남길지 고르고, 남기지 않으면 기기 기록도 사라진다", async () => {
    const { section, user, repo, calls, sync } = await renderSignedIn();
    await user.click(within(section).getByRole("button", { name: "계정 지우기" }));
    const dialog = await screen.findByRole("dialog", { name: "계정을 지울까요?" });
    const keep = within(dialog).getByRole("checkbox", { name: "이 기기의 기록은 남기기" }) as HTMLInputElement;
    expect(keep.checked).toBe(true);
    await user.click(keep);
    await user.click(within(dialog).getByRole("button", { name: "계정 지우기" }));
    await vi.waitFor(() => expect(calls.deleteAccount).toBe(1));
    await vi.waitFor(() => expect(sync.getState().status).toBe("guest"));
    expect(await repo.entries.getAll()).toEqual([]);
  });

  it("로그아웃은 기기 기록을 남길지 고르고, 남기면 기록이 그대로다", async () => {
    const { section, user, repo, calls } = await renderSignedIn();
    await user.click(within(section).getByRole("button", { name: "로그아웃" }));
    const dialog = await screen.findByRole("dialog", { name: "로그아웃할까요?" });
    await user.click(within(dialog).getByRole("button", { name: "기록 남기고 로그아웃" }));
    await vi.waitFor(() => expect(calls.signOut).toBe(1));
    expect((await repo.entries.getAll()).length).toBe(1);
    expect(await screen.findByRole("button", { name: "Google로 로그인" })).toBeTruthy();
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

  it("기기 기록의 주인이 다른 계정이면 섞지 않고 고르게 한다", async () => {
    const { sync } = await renderSignedIn();
    sync.setState({ status: "other_account" });
    const dialog = await screen.findByRole("dialog", { name: "다른 계정의 기록이 있어요" });
    expect(within(dialog).getByRole("button", { name: "이 기기 기록 지우고 이 계정 기록 받기" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "로그아웃" })).toBeTruthy();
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
          <MyPage />
        </AppStoreProvider>
      </NextIntlClientProvider>,
    );
    const section = await screen.findByRole("region", { name: "기록 지키기" });
    // 테스트는 한국 시간으로 돈다(vitest.config). UTC로 쓰면 오전 11:48이다
    expect(within(section).getByRole("status").textContent).toContain("오후 8:48");
  });
});

