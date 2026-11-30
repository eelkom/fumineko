import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { MyPage } from "@/features/me/MyPage";
import { ReportScreen } from "@/features/report/ReportScreen";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { TodayScreen } from "./TodayScreen";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app", useSearchParams: () => new URLSearchParams() }));
afterEach(cleanup);

const NOW = new Date(2026, 10, 28, 9);
const SCREENS = { today: TodayScreen, me: MyPage, report: ReportScreen };
function render(repo: WebRepository, screenEl: keyof typeof SCREENS = "today") {
  const Screen = SCREENS[screenEl];
  const store = createAppStore(repo, clockAt(NOW), undefined, undefined, { sampleWeek: true });
  renderWithIntl(<AppStoreProvider store={store}><Screen /></AppStoreProvider>);
  return store;
}
const stage = () => screen.getByRole("region", { name: "지금까지 자란 허리" });

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
describe.skip("일주일 예시", () => {
  it("AC-1 AC-2 AC-3 처음 열면 예시 표시 줄이 있고, 허리에 예시 마디가 이어지지만 길이 숫자는 선물 마디만 센다", async () => {
    render(createMemoryRepository());
    expect(await screen.findByText("지난 일주일은 예시예요. 첫 봉투부터 내 기록이 쌓여요.")).toBeTruthy();
    expect(within(stage()).getByText("허리 10cm")).toBeTruthy();
    // 보조기기에도 예시 마디는 예시라고 읽히고, 마디 수는 선물 마디만 센다
    expect(within(stage()).getByRole("button", { name: "예시 마디 6" })).toBeTruthy();
    expect(within(stage()).getByRole("button", { name: "2번째 마디, 전체 2개" })).toBeTruthy();
  });

  it("AC-3 돌아보기에도 예시 표시 줄이 있다", async () => {
    render(createMemoryRepository(), "report");
    expect(await screen.findByText("지난 일주일은 예시예요. 첫 봉투부터 내 기록이 쌓여요.")).toBeTruthy();
  });

  it("AC-1 예시 마디를 누르면 그날 기분과 예시 한 줄, 후미의 예시 답장이 보인다", async () => {
    render(createMemoryRepository());
    await userEvent.click(await screen.findByRole("button", { name: "예시 마디 6" }));
    expect(within(stage()).getByText("따뜻한 코코아 한 잔")).toBeTruthy();
    expect(within(stage()).getByText(/오늘도 봉투가 도톰하네\. 이것도 잘 접어 둘게\./)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "예시 마디 2" }));
    expect(within(stage()).getByText(/오늘도 와 줘서 고마워\./)).toBeTruthy();
  });

  it("AC-4 첫 봉투를 보내고 첫 답장 시트를 닫는 순간 예시와 표시 줄이 걷힌다", async () => {
    const store = render(createMemoryRepository());
    await userEvent.click(await screen.findByRole("radio", { name: "좋아" }));
    await userEvent.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    // 답장 시트가 열려 있는 동안에는 예시가 남는다
    await userEvent.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
    const sheet = await screen.findByRole("dialog", { name: /의 답장$/ });
    expect(screen.getByText(/지난 일주일은 예시예요/)).toBeTruthy();
    await userEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(screen.queryByText(/지난 일주일은 예시예요/)).toBeNull();
    expect(store.getState().segments.some((s) => s.isSample)).toBe(false);
    expect(within(stage()).getByText("허리 15cm")).toBeTruthy();
  });

  it("AC-5 후미 탭의 예시 다시 보기는 오늘 화면으로 가는 링크이고 누르면 예시를 다시 보인다. 예시가 보이는 동안에는 없다", async () => {
    const repo = createMemoryRepository();
    const first = createAppStore(repo, clockAt(new Date(2026, 10, 27, 9)));
    await first.getState().init();
    await first.getState().addEntry({ mood: 3 });
    const store = render(repo, "me");
    const link = await screen.findByRole("link", { name: "예시 다시 보기" });
    expect(link.getAttribute("href")).toBe("/ko/app");
    await userEvent.click(link);
    expect(store.getState().sample?.mode).toBe("replay");
    expect(screen.queryByRole("link", { name: "예시 다시 보기" })).toBeNull();
  });

  it("AC-5 다시 보기 중에는 표시 줄에 접기가 있고, 누르면 걷힌다", async () => {
    const repo = createMemoryRepository();
    const first = createAppStore(repo, clockAt(new Date(2026, 10, 27, 9)));
    await first.getState().init();
    await first.getState().addEntry({ mood: 3 });
    const store = render(repo);
    await screen.findByRole("region", { name: "지금까지 자란 허리" });
    store.getState().showSample();
    await userEvent.click(await screen.findByRole("button", { name: "접기" }));
    expect(screen.queryByText("예시 일주일을 보고 있어요.")).toBeNull();
    expect(store.getState().sample).toBeNull();
  });
});
