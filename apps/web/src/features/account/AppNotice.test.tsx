import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";
import { axeViolations } from "@/test/axe";
import { AppNotice } from "./AppNotice";

afterEach(cleanup);
const URL = "https://apps.apple.com/app/id6740000000";
const user = { id: "u1", email: "a@example.com", method: "google" as const };

function renderNotice(repo = createMemoryRepository(), url: string | null = URL) {
  const store = createAppStore(repo, clockAt(new Date(2026, 11, 13, 21)));
  const { sync } = fakeSync(store, repo, user);
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      <AppNotice url={url} />
    </AppStoreProvider>,
  );
  return { store, sync, repo };
}

describe("로그인 직후 앱 안내", () => {
  it("AC-9 로그인을 마치고 동기화가 끝나면 한 번 열리고, 닫은 뒤 다시 로그인해도 열리지 않는다", async () => {
    const { sync, repo } = renderNotice();
    expect(screen.queryByRole("dialog")).toBeNull();
    sync.setState({ status: "synced", signedIn: true, loginCompleted: true });
    const sheet = await screen.findByRole("dialog", { name: "앱에서도 이어서 써요" });
    expect(within(sheet).getByRole("link", { name: "App Store에서 받기" }).getAttribute("href")).toBe(URL);
    expect(await axeViolations(document.body)).toEqual([]);
    await userEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    await expect.poll(async () => (await repo.profiles.getAll())[0]?.appInviteOn).toBe("2026-12-13");
    cleanup();
    const again = renderNotice(repo);
    again.sync.setState({ status: "synced", signedIn: true, loginCompleted: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-9 이미 로그인한 채로 연 화면과 App Store 앱 ID가 없는 웹에서는 열리지 않는다", async () => {
    const { sync } = renderNotice();
    sync.setState({ status: "synced", signedIn: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    const noId = renderNotice(createMemoryRepository(), null);
    noId.sync.setState({ status: "synced", signedIn: true, loginCompleted: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-9 본 날을 저장하지 못해도 안내는 열렸다가 닫히면 걷힌다", async () => {
    const repo = createMemoryRepository();
    const write = repo.write.bind(repo);
    repo.write = async (records) => {
      if (records.profiles) throw new Error("boom");
      return write(records);
    };
    const { sync } = renderNotice(repo);
    sync.setState({ status: "synced", signedIn: true, loginCompleted: true });
    const sheet = await screen.findByRole("dialog", { name: "앱에서도 이어서 써요" });
    await userEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
  });
});
