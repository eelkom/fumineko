import { createEntry, type DomainDeps, type Mood } from "@fumineko/domain";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EnvelopesScreen } from "@/features/me/EnvelopesScreen";
import { MyPage } from "@/features/me/MyPage";
import { ReportScreen } from "@/features/report/ReportScreen";
import { TodayScreen } from "@/features/today/TodayScreen";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app", useSearchParams: () => new URLSearchParams() }));
afterEach(cleanup);

let n = 0;
const on = (d: number, mood: Mood) => createEntry({ now: () => new Date(2026, 10, d, 21), uuid: () => `53000000-0000-4000-8000-${String(++n).padStart(12, "0")}` } satisfies DomainDeps, { mood });
const SCREENS = { today: TodayScreen, report: ReportScreen, me: MyPage, envelopes: EnvelopesScreen };

function renderScreen(name: keyof typeof SCREENS, entries: ReturnType<typeof on>[]) {
  const Screen = SCREENS[name];
  const store = createAppStore(createMemoryRepository({ entries }), clockAt(new Date(2026, 10, 28, 9)));
  const { container } = renderWithIntl(
    <AppStoreProvider store={store}>
      <Screen />
    </AppStoreProvider>,
  );
  return container;
}

/** 우표마다 "종류 크기"를 모은다 */
const stampsIn = (el: Element | null) => [...(el?.querySelectorAll<HTMLElement>("[data-stamp]") ?? [])].map((s) => `${s.dataset.stamp} ${s.dataset.size}`);

describe("AC-2 우표를 쓰는 곳은 모두 우표 컴포넌트를 쓴다", () => {
  it("AC-2 오늘 기록 전: 기분 칸 다섯은 L, 날짜 띠는 M, 길이 캡션 아이콘은 선물 M", async () => {
    const c = renderScreen("today", [on(26, 3), on(27, 4)]);
    await waitFor(() => expect(c.querySelectorAll('input[name="mood"]')).toHaveLength(5));
    expect(stampsIn(c.querySelector('input[name="mood"]')?.closest("fieldset") ?? null)).toEqual(["1 L", "2 L", "3 L", "4 L", "5 L"]);
    expect(stampsIn(screen.getByRole("list", { name: "최근 7일" }))).toEqual(expect.arrayContaining(["3 M", "4 M"]));
    expect(stampsIn(c.querySelector("[class*=captionText]"))).toEqual(["gift M"]);
    // 오늘 기록 전 칸은 우표가 아니라 빈 자리다
    expect(stampsIn(c.querySelector("[aria-current=date]"))).toEqual([]);
    expect(c.querySelector("[aria-current=date] [class*=daySlot]")).not.toBeNull();
  });

  it("AC-2 오늘 기록한 뒤: 오늘 보낸 봉투 줄은 M 우표다", async () => {
    renderScreen("today", [on(28, 5)]);
    const done = await screen.findByRole("region", { name: /최고야/ });
    expect(stampsIn(done)).toEqual(["5 M"]);
  });

  it("AC-2 돌아보기: 달력 칸은 M, 범례는 S", async () => {
    renderScreen("report", [on(26, 3), on(27, 4)]);
    const calendar = await screen.findByRole("list", { name: /달력/ });
    expect(stampsIn(calendar)).toEqual(expect.arrayContaining(["3 M", "4 M"]));
    expect(stampsIn(screen.getByRole("list", { name: /기분/ }))).toEqual(["3 S", "4 S"]);
  });

  it("AC-2 후미 탭 우표첩 열린 칸은 기분 4 L", async () => {
    renderScreen("me", [on(26, 3), on(27, 4)]);
    await waitFor(() => expect(document.querySelector("#me-stamp-book")).not.toBeNull());
    expect(stampsIn(document.querySelector("#me-stamp-book")?.closest("section") ?? null)).toEqual(["4 L"]);
  });

  it("AC-2 보낸 봉투 목록 화면은 M", async () => {
    renderScreen("envelopes", [on(26, 3), on(27, 4)]);
    const list = await screen.findByRole("list");
    expect(stampsIn(list)).toEqual(["4 M", "3 M"]);
  });
});

describe("AC-3 우표 모양을 따로 그리는 CSS가 없다", () => {
  const SRC = join(process.cwd(), "src");
  const cssFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? cssFiles(join(dir, e.name)) : e.name.endsWith(".css") ? [join(dir, e.name)] : []));

  it.each(cssFiles(SRC).map((f) => [relative(SRC, f), f]))("AC-3 %s에 천공 점선(dotted)이 없다", (_, file) => {
    const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/\bdotted\b/);
  });
});
