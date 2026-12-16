import { createEntry } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clockAt } from "@/test/clock";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";
import { AccountDialogs } from "./AccountDialogs";
import { LazyAccountDialogs } from "./LazyAccountDialogs";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app" }));

const now = new Date(2026, 10, 29, 21);
afterEach(cleanup);

/** 처음 만든 계정으로 로그인해 돌아온 화면 */
async function renderNewAccount({ owner }: { owner?: string } = {}) {
  const entry = createEntry(clockAt(now), { mood: 3 });
  const repo = createMemoryRepository({ entries: [entry] });
  if (owner) await repo.syncState.put({ userId: owner, cursor: "1", known: {} });
  const store = createAppStore(repo, clockAt(now));
  const { sync, calls } = fakeSync(store, repo, { id: "u1", email: "fumi@example.com" }, { consented: false, restore: true });
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <AccountDialogs />
    </AppStoreProvider>,
  );
  const dialog = await screen.findByRole("dialog", { name: "시작하기 전에 확인해 주세요" });
  return { entry, repo, sync, calls, dialog, user: userEvent.setup() };
}

describe("처음 로그인할 때 동의 창", () => {
  it("AC-5 만 14세 이상 확인과 이용약관 동의를 모두 켜야 동의할 수 있고, 약관과 처리방침을 새 탭에서 읽는다", async () => {
    const { dialog, user } = await renderNewAccount();
    const confirm = screen.getByRole<HTMLButtonElement>("button", { name: "동의하고 시작하기" });
    expect(confirm.disabled).toBe(true);
    await user.click(screen.getByRole("checkbox", { name: "만 14세 이상이에요" }));
    expect(confirm.disabled).toBe(true);
    await user.click(screen.getByRole("checkbox", { name: "이용약관에 동의해요" }));
    expect(confirm.disabled).toBe(false);
    expect(screen.getByRole("link", { name: "이용약관" }).getAttribute("href")).toBe("/ko/terms");
    expect(screen.getByRole("link", { name: "개인정보처리방침" }).getAttribute("href")).toBe("/ko/privacy");
    expect(screen.getByRole("link", { name: "개인정보처리방침" }).getAttribute("target")).toBe("_blank");
    expect(dialog.textContent).toContain("이 기기의 기록을 계정에 올려");
  });

  it("#626 AC-6 기기에 다른 계정의 기록이 있으면 그 기록을 이 계정에 올린다고 말하지 않고, 동의하지 않으면 그대로 둔다", async () => {
    const { dialog, entry, repo, sync, user } = await renderNewAccount({ owner: "u0" });
    expect(dialog.textContent).toContain("다른 계정의 기록은 이 계정에 올리지 않아요");
    expect(dialog.textContent).not.toContain("이 기기의 기록을 계정에 올려");
    await user.click(screen.getByRole("button", { name: "동의하지 않아요" }));
    await vi.waitFor(() => expect(sync.getState().status).toBe("guest"));
    expect(await repo.entries.getAll()).toEqual([entry]);
    expect((await repo.syncState.get())?.userId).toBe("u0");
  });

  it("AC-6 동의하면 판을 남기고 창이 닫히며 기록을 맞춘다", async () => {
    const { calls, sync, user } = await renderNewAccount();
    await user.click(screen.getByRole("checkbox", { name: "만 14세 이상이에요" }));
    await user.click(screen.getByRole("checkbox", { name: "이용약관에 동의해요" }));
    await user.click(screen.getByRole("button", { name: "동의하고 시작하기" }));
    await vi.waitFor(() => expect(sync.getState().status).toBe("synced"));
    expect(calls.consents).toEqual([{ terms: "1.0", privacy: "1.0", ageConfirmed: true }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-7 동의하지 않으면 계정을 지우고 손님으로 돌아가며 기기 기록은 남는다", async () => {
    const { calls, entry, repo, sync, user } = await renderNewAccount();
    expect(screen.getByText(/방금 만든 계정을 지우고/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "동의하지 않아요" }));
    await vi.waitFor(() => expect(sync.getState().status).toBe("guest"));
    expect(calls.deleteAccount).toBe(1);
    expect(calls.consents).toEqual([]);
    expect(await repo.entries.getAll()).toEqual([entry]);
  });
});

describe("레이아웃의 계정 창 입구", () => {
  it("동기화가 사람을 기다리지 않으면 아무것도 그리지 않고, 기다리면 늦게 불러온 창을 연다", async () => {
    const entry = createEntry(clockAt(now), { mood: 3 });
    const repo = createMemoryRepository({ entries: [entry] });
    const store = createAppStore(repo, clockAt(now));
    const { sync } = fakeSync(store, repo, { id: "u1", email: "fumi@example.com" }, { consented: false, restore: true });
    renderWithIntl(
      <AppStoreProvider store={store} sync={sync}>
        <LazyAccountDialogs />
      </AppStoreProvider>,
    );
    expect(await screen.findByRole("dialog", { name: "시작하기 전에 확인해 주세요" })).toBeTruthy();
  });

  it("로그인하지 않았으면 창이 없다", async () => {
    const store = createAppStore(createMemoryRepository(), clockAt(now));
    renderWithIntl(
      <AppStoreProvider store={store}>
        <p>화면</p>
        <LazyAccountDialogs />
      </AppStoreProvider>,
    );
    await screen.findByText("화면");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
