import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { DangolEntrances } from "./DangolEntrances";

afterEach(cleanup);

function renderEntrances() {
  const store = createAppStore(createMemoryRepository(), clockAt(new Date(2026, 11, 13, 13)));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <DangolEntrances />
    </AppStoreProvider>,
  );
}

describe("무료 마당의 단골 입구", () => {
  it("AC-7 잠긴 꾸미기 다섯 칸과 이모티콘, 단골 혜택 보기, 7일 무료로 해 보기 카드가 있다", async () => {
    renderEntrances();
    const decorate = await screen.findByRole("region", { name: "꾸미기" });
    const items = within(decorate).getAllByRole("listitem").map((li) => within(li).getByRole("button").getAttribute("aria-label"));
    expect(items).toEqual(["방울 모자 단골에게 열려요", "노란 목도리 단골에게 열려요", "빨간 베레모 단골에게 열려요", "잠옷 고깔 단골에게 열려요", "벚꽃 핀 단골에게 열려요"]);
    expect(within(decorate).getByRole("button", { name: "이모티콘 단골에게 열려요" })).toBeTruthy();
    expect(within(decorate).getByRole("button", { name: "단골 혜택 보기" })).toBeTruthy();
    const card = screen.getByRole("region", { name: "후미네 마당이 북적여요" });
    expect(card.textContent).toContain("친구가 매일 번갈아 놀러 와요. 꾸미기도 열려요");
  });

  it("AC-7 카드를 누르면 결제 화면 대신 단골은 앱에서 열려요 시트가 열린다", async () => {
    renderEntrances();
    await userEvent.click(await screen.findByRole("button", { name: "7일 무료로 해 보기" }));
    expect(await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeTruthy();
  });

  it("AC-7 잠긴 꾸미기를 눌러도 같은 시트가 열리고, 닫으면 사라진다", async () => {
    renderEntrances();
    await userEvent.click(await screen.findByRole("button", { name: "방울 모자 단골에게 열려요" }));
    const dialog = await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" });
    await userEvent.click(within(dialog).getByRole("button", { name: "닫기" }));
    await screen.findByRole("button", { name: "방울 모자 단골에게 열려요" });
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
  });
});
