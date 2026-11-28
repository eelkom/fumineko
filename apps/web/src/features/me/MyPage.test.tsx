import { chooseCharacter, createEntry, currentCompanion, notesEnabled, type DomainDeps, yearLettersEnabled } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { renderMe } from "./testUtils";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));

afterEach(cleanup);

let n = 0;
const on = (y: number, m: number, d: number, extra: { isSample?: boolean } = {}) => {
  const deps: DomainDeps = { now: () => new Date(y, m - 1, d, 21), uuid: () => `30000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood: 3 }), ...extra };
};
const TODAY = new Date(2026, 10, 24, 9);

describe("AC-4 마이페이지 연속 기록", () => {
  it("AC-4 지금 이어진 일수와 가장 길었던 일수를 보인다", async () => {
    const entries = [on(2026, 11, 18), on(2026, 11, 19), on(2026, 11, 20), on(2026, 11, 23), on(2026, 11, 24), on(2026, 11, 15, { isSample: true })];
    renderMe(createMemoryRepository({ entries }), TODAY);
    const streak = await screen.findByRole("region", { name: "연속 기록" });
    const stats = within(streak).getAllByRole("definition").map((d) => d.textContent);
    expect(within(streak).getAllByRole("term").map((d) => d.textContent)).toEqual(["지금", "가장 길게"]);
    expect(stats).toEqual(["2일", "3일"]);
  });

  it("AC-4 연속 기록이 끊겼으면 지금 칸은 0일 대신 다시 시작을 보인다", async () => {
    renderMe(createMemoryRepository({ entries: [on(2026, 11, 18), on(2026, 11, 19), on(2026, 11, 20)] }), TODAY);
    const streak = await screen.findByRole("region", { name: "연속 기록" });
    expect(within(streak).getAllByRole("definition").map((d) => d.textContent)).toEqual(["오늘 다시 시작", "3일"]);
  });

  it("AC-4 기록이 없으면 일수 대신 안내를 보인다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const streak = await screen.findByRole("region", { name: "연속 기록" });
    expect(within(streak).queryAllByRole("definition")).toEqual([]);
    expect(within(streak).getByText(/아직 기록이 없어요/)).toBeTruthy();
  });
});

describe("AC-5 마이페이지 기록 목록", () => {
  it("AC-5 기록을 최근 것부터 날짜·기분·한 줄로 보이고, 오늘 화면의 그날로 가는 링크다", async () => {
    const entries = [on(2026, 11, 22), { ...on(2026, 11, 24), note: "산책" }];
    renderMe(createMemoryRepository({ entries }), TODAY);
    const list = await screen.findByRole("region", { name: "보낸 봉투" });
    const links = within(list).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/ko/app?date=2026-11-24", "/ko/app?date=2026-11-22"]);
    expect(links[0]?.textContent).toMatch(/11월 24일.*그럭저럭.*산책/);
    expect(links[1]?.textContent).toContain("우표만 붙여 보냈어요");
  });

  it("AC-5 기록이 없으면 안내를 보인다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const list = await screen.findByRole("region", { name: "보낸 봉투" });
    expect(within(list).queryAllByRole("link")).toEqual([]);
    expect(within(list).getByText(/최근 것부터 쌓여요/)).toBeTruthy();
  });
});

describe("AC-6 마이페이지 설정", () => {
  it("AC-6 설정에 언어 메뉴와 기록이 저장되는 곳 안내가 있다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const settings = await screen.findByRole("region", { name: "설정" });
    expect(within(settings).getByRole("navigation", { name: "언어" })).toBeTruthy();
    expect(within(settings).getByRole("link", { name: "English" }).getAttribute("href")).toBe("/en/app/me?remember");
    expect(within(settings).getByText(/이 브라우저에만/)).toBeTruthy();
  });
});

describe("짝꿍", () => {
  it("AC-4 처음에는 후미만이 골라져 있고, 포테를 짝꿍으로 고르면 놀기 무대는 후미 그대로이며 마디와 기록도 그대로다", async () => {
    const repo = createMemoryRepository({ entries: [on(2026, 11, 24)] });
    const store = renderMe(repo, TODAY);
    const group = await screen.findByRole("group", { name: "짝꿍" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.closest("label")?.textContent)).toEqual(["후미만", "소바", "포테", "유즈"]);
    expect(within(group).getByRole("radio", { name: "후미만" })).toHaveProperty("checked", true);
    const before = { entries: store.getState().entries, segments: store.getState().segments };

    const stage = () => screen.getByRole("region", { name: "같이 놀기" }).querySelector("svg[data-character]");
    expect(stage()?.getAttribute("data-character")).toBe("fumi");
    await userEvent.setup().click(within(group).getByRole("radio", { name: "포테" }));
    await waitFor(() => expect(currentCompanion(store.getState().profiles)).toBe("pote"));
    expect(stage()?.getAttribute("data-character")).toBe("fumi");
    expect(within(group).getByRole("radio", { name: /포테/ })).toHaveProperty("checked", true);
    expect({ entries: store.getState().entries, segments: store.getState().segments }).toEqual(before);
    expect(screen.getByText(/편지는 늘 후미가 써요/)).toBeTruthy();
  });

  it("AC-4 고른 짝꿍 칸에만 물어 온 답장 수가 보인다", async () => {
    renderMe(createMemoryRepository({ entries: [on(2026, 11, 22), on(2026, 11, 24)], profiles: [chooseCharacter(undefined, "yuzu", clockAt(TODAY))] }), TODAY);
    const group = await screen.findByRole("group", { name: "짝꿍" });
    expect(within(group).getByRole("radio", { name: /유즈/ }).closest("label")?.textContent).toBe("유즈답장 2통 물어 옴");
    expect(within(group).getByRole("radio", { name: "소바" }).closest("label")?.textContent).toBe("소바");
  });

  it("AC-4 고른 짝꿍이 다시 열어도 골라져 있다", async () => {
    const repo = createMemoryRepository();
    renderMe(repo, TODAY);
    await userEvent.setup().click(await screen.findByRole("radio", { name: "유즈" }));
    await waitFor(async () => expect((await repo.profiles.getAll())[0]?.character).toBe("yuzu"));
    cleanup();
    renderMe(repo, TODAY);
    expect(await screen.findByRole("radio", { name: /유즈/ })).toHaveProperty("checked", true);
  });

  it("마이페이지 글에 품종명이 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("group", { name: "짝꿍" });
    expect(document.body.textContent).not.toMatch(/닥스|코기|먼치킨|오리엔탈/);
  });
});

describe("오늘의 쪽지 설정", () => {
  it("AC-6 설정에서 쪽지를 끄고 켤 수 있고, 다시 열어도 그대로다", async () => {
    const repo = createMemoryRepository();
    const store = renderMe(repo, TODAY);
    const toggle = await screen.findByRole("checkbox", { name: "오늘의 쪽지 받기" });
    expect(toggle).toHaveProperty("checked", true);
    await userEvent.setup().click(toggle);
    await waitFor(() => expect(notesEnabled(store.getState().profiles)).toBe(false));
    cleanup();
    renderMe(repo, TODAY);
    expect(await screen.findByRole("checkbox", { name: "오늘의 쪽지 받기" })).toHaveProperty("checked", false);
  });
});

describe("1년 배달 설정", () => {
  it("AC-4 설정에서 1년 배달을 끄고 켤 수 있고, 다시 열어도 그대로다", async () => {
    const repo = createMemoryRepository();
    const store = renderMe(repo, TODAY);
    const toggle = await screen.findByRole("checkbox", { name: "1년 배달 받기" });
    expect(toggle).toHaveProperty("checked", true);
    await userEvent.setup().click(toggle);
    await waitFor(() => expect(yearLettersEnabled(store.getState().profiles)).toBe(false));
    cleanup();
    renderMe(repo, TODAY);
    expect(await screen.findByRole("checkbox", { name: "1년 배달 받기" })).toHaveProperty("checked", false);
  });
});

describe("힘들 때", () => {
  it("AC-4 기록이 없어도 마이페이지에 힘들 때 메뉴와 연락할 곳이 있다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const help = await screen.findByRole("region", { name: "힘들 때" });
    expect(within(help).getByRole("link", { name: "109에 전화하기" }).getAttribute("href")).toBe("tel:109");
    expect(within(help).getByRole("link", { name: "사이트 열기" }).getAttribute("href")).toBe("https://findahelpline.com");
  });

  it("AC-3 힘들 때에 기기 안에서 살피고 밖으로 보내지 않는다는 한 줄이 있다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const help = await screen.findByRole("region", { name: "힘들 때" });
    expect(within(help).getByText(/이 기기 안에서만 살펴요.*밖으로 보내지 않/)).toBeTruthy();
  });
});
