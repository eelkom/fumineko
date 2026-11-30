import { createSegment } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MonthlyCard } from "@/features/report/MonthlyCard";
import { WeeklyCard } from "@/features/report/WeeklyCard";
import { renderMe } from "@/features/me/testUtils";
import { renderToday } from "@/features/today/testUtils";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { playScale, PLAY_SCALE } from "@/entities/pet/PetPlay";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me", useSearchParams: () => new URLSearchParams() }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// 밤 10시. 하늘은 기기 시각만 따르므로 Date만 바꾼다(저장소를 읽는 타이머는 그대로 둔다)
const NIGHT = new Date(2026, 10, 26, 22);
const atNight = () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NIGHT);
};
const renderIn = (ui: ReactNode) =>
  renderWithIntl(<AppStoreProvider store={createAppStore(createMemoryRepository(), clockAt(NIGHT))}>{ui}</AppStoreProvider>);
const skies = (root: ParentNode) => [...root.querySelectorAll("svg[data-sky]")];
const postboxes = (root: ParentNode) => root.querySelectorAll("[data-part=postbox]").length;

describe("세 화면의 골목", () => {
  it("AC-1 AC-4 월간 담장 달력 뒤에 기기 시각의 하늘과 지붕선이 있고 우체통은 없다", async () => {
    atNight();
    renderIn(<MonthlyCard />);
    const month = await screen.findByRole("article", { name: "11월의 후미" });
    expect(skies(month).map((s) => s.getAttribute("data-sky"))).toEqual(["night"]);
    expect(postboxes(month)).toBe(0);
  });

  it("AC-2 AC-4 주간 작은 무대 뒤에 골목이 있고 우체통은 없다", async () => {
    atNight();
    renderIn(<WeeklyCard />);
    const week = await screen.findByRole("article", { name: /오늘까지$/ });
    expect(skies(week).map((s) => s.getAttribute("data-sky"))).toEqual(["night"]);
    expect(postboxes(week)).toBe(0);
  });

  it("AC-2 AC-4 후미 탭 놀기 무대 뒤에 골목이 있고 우체통은 없다", async () => {
    atNight();
    renderMe(createMemoryRepository(), NIGHT);
    const play = await screen.findByRole("region", { name: "같이 놀기" });
    expect(skies(play).map((s) => s.getAttribute("data-sky"))).toEqual(["night"]);
    expect(postboxes(play)).toBe(0);
  });

  it("AC-2 AC-4 오늘 화면 무대에만 우체통이 있고 하늘은 같은 시각을 따른다", async () => {
    atNight();
    renderToday(createMemoryRepository(), NIGHT);
    const stage = await screen.findByRole("region", { name: "지금까지 자란 허리" });
    expect(skies(stage).map((s) => s.getAttribute("data-sky"))).toEqual(["night"]);
    expect(postboxes(stage)).toBe(1);
  });
});

describe("놀기 무대 배율", () => {
  it("AC-3 허리가 길면 놀기 무대가 넘침 표시를 켜 머리 쪽을 오른쪽에 붙이고, 짧으면 끈다", async () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(375);
    renderMe(createMemoryRepository(), NIGHT);
    const stage = () => screen.getByRole("region", { name: "같이 놀기" }).querySelector("svg[data-character]")!.closest("[style]")!.parentElement!;
    await screen.findByRole("region", { name: "같이 놀기" });
    // 선물 마디 둘뿐인 짧은 허리
    expect(stage().hasAttribute("data-overflow")).toBe(false);
    cleanup();
    const deps = clockAt(NIGHT);
    const segments = Array.from({ length: 30 }, () => createSegment(deps, { source: "gift" }));
    renderMe(createMemoryRepository({ segments }), NIGHT);
    await screen.findByRole("region", { name: "같이 놀기" });
    expect(stage().hasAttribute("data-overflow")).toBe(true);
    width.mockRestore();
  });

  it("AC-3 허리가 짧으면 무대 폭에 맞춰 줄이되 0.7배를 넘지 않는다", () => {
    expect(playScale(375, 300)).toEqual({ scale: 0.7, overflow: false });
    expect(playScale(375, 520).overflow).toBe(false);
    // 무대 양옆에 12씩 남긴 351 폭에 520 폭 몸을 맞춘다
    expect(playScale(375, 520).scale).toBeCloseTo(0.675, 3);
  });

  // 0.62는 확정 시안 16(놀기 무대 확대)의 배율이다
  it("AC-3 허리가 길면 0.62배 아래로 줄이지 않고 무대 밖으로 넘친다(머리 쪽을 보인다)", () => {
    expect(PLAY_SCALE.min).toBe(0.62);
    for (const width of [600, 1200, 4000]) expect(playScale(375, width)).toEqual({ scale: 0.62, overflow: true });
  });
});
