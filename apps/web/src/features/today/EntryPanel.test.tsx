import "fake-indexeddb/auto";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository, openIndexedDbRepository, type WebRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";

const opened: WebRepository[] = [];
afterEach(() => {
  cleanup();
  opened.splice(0).forEach((r) => r.close());
});
const evening = new Date(2026, 10, 24, 21);
const links = () => screen.getAllByRole("button", { name: /번째 마디/ }).length;

describe("오늘 기록", () => {
  it("AC-3 기분을 고르고 허리 늘리기를 누르면 마디가 하나 늘고 새로고침해도 남는다", async () => {
    const user = userEvent.setup();
    const repo = await openIndexedDbRepository("today-ac3");
    opened.push(repo);
    renderToday(repo, evening);
    const grow = await screen.findByRole("button", { name: "허리 늘리기 +5cm" });
    expect((grow as HTMLButtonElement).disabled).toBe(true);
    expect(links()).toBe(2);

    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), "새 산책 코스");
    await user.click(grow);

    expect(await screen.findByRole("heading", { name: "오늘의 기록 · 좋아" })).toBeTruthy();
    expect(screen.getByText("새 산책 코스", { selector: "p" })).toBeTruthy();
    expect(links()).toBe(3);
    expect(screen.getByText("허리 15cm")).toBeTruthy();

    // 새로고침: 같은 DB를 새로 열어 처음부터 그린다
    cleanup();
    const reopened = await openIndexedDbRepository("today-ac3");
    opened.push(reopened);
    renderToday(reopened, evening);
    expect(await screen.findByRole("heading", { name: "오늘의 기록 · 좋아" })).toBeTruthy();
    expect(links()).toBe(3);
  });

  it("오늘 기록을 고치면 기분과 한 줄이 바뀌고 마디는 늘지 않는다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "별로야" }));
    await user.click(screen.getByRole("button", { name: "허리 늘리기 +5cm" }));
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    expect(screen.getByRole("heading", { name: "오늘 기록 고치기" })).toBeTruthy();
    expect((screen.getByRole("radio", { name: "별로야" }) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole("radio", { name: "최고야" }));
    await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), "해가 났다");
    await user.click(screen.getByRole("button", { name: "고친 기록 저장" }));
    expect(await screen.findByRole("heading", { name: "오늘의 기록 · 최고야" })).toBeTruthy();
    expect(links()).toBe(3);
  });

  it("저장하지 못하면 고른 기분과 한 줄을 그대로 두고 다시 누르게 한다", async () => {
    const user = userEvent.setup();
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    await user.click(await screen.findByRole("radio", { name: "그럭저럭" }));
    await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), "남겨야 할 말");
    repo.write = () => Promise.reject(new Error("quota"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await user.click(screen.getByRole("button", { name: "허리 늘리기 +5cm" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "한 줄 기록" }) as HTMLInputElement).value).toBe("남겨야 할 말");
    expect((screen.getByRole("radio", { name: "그럭저럭" }) as HTMLInputElement).checked).toBe(true);
    expect(links()).toBe(2);
  });

  it("AC-11 키보드만으로 기분을 고르고 기록한다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    const first = await screen.findByRole("radio", { name: "힘들어" });
    first.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect((screen.getByRole("radio", { name: "좋아" }) as HTMLInputElement).checked).toBe(true);
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "허리 늘리기 +5cm" }));
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "오늘의 기록 · 좋아" })).toBeTruthy();
  });
});
