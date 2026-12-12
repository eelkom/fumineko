import { chooseCharacter, createEntry, createSegment, type DomainDeps } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderMe } from "./testUtils";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

let n = 0;
const at = (y: number, m: number, d: number): DomainDeps => ({ now: () => new Date(y, m - 1, d, 21), uuid: () => `50000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const TODAY = new Date(2026, 10, 28, 9);

describe("후미 탭 머리: 함께한 날", () => {
  it("AC-1 맨 위에 후미 얼굴과 이름, 함께한 날 n일, 처음 만난 날이 보이고, 짝꿍을 골라 두었어도 짝꿍 줄은 없다", async () => {
    const entries = [createEntry(at(2026, 11, 20), { mood: 3 }), createEntry(at(2026, 11, 25), { mood: 4 }), createEntry(at(2026, 11, 26), { mood: 5 })];
    const segments = [createSegment(at(2026, 11, 6), { source: "gift" })];
    renderMe(createMemoryRepository({ entries, segments, profiles: [chooseCharacter(undefined, "yuzu", clockAt(TODAY))] }), TODAY);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("후미");
    const intro = screen.getByRole("region", { name: "후미" });
    expect(within(intro).getByRole("heading", { level: 2 }).textContent).toBe("후미");
    // AC-3 소개 아래 세 칸: 함께한 날, 처음 만난 날, 지금 허리(선물 한 장 5cm)
    const cells = [...intro.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]);
    expect(cells).toEqual([
      ["함께한 날", "3일"],
      ["처음 만난 날", "11.6"],
      ["지금 허리", "5cm"],
    ]);
  });

  it("AC-2 연속 일수와 가장 길었던 일수가 화면 어디에도 없다", async () => {
    const entries = [createEntry(at(2026, 11, 26), { mood: 3 }), createEntry(at(2026, 11, 27), { mood: 3 })];
    renderMe(createMemoryRepository({ entries }), TODAY);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("region", { name: "연속 기록" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/연속|가장 길게|다시 시작/);
  });
});

describe("웹에는 가격이 없다", () => {
  it("웹 화면 코드는 가격표를 가져오지 않고 가격 문구 키가 없다", () => {
    const src = join(process.cwd(), "src");
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    const users = files.filter((f) => /STAMP_BOOK_PRICES|priceCurrencyFor/.test(readFileSync(join(src, f), "utf8")));
    expect(users).toEqual([]);
    for (const locale of ["ko", "en", "ja"] as const) expect(Object.keys(messages[locale].me).filter((k) => k.startsWith("stampBookPrice"))).toEqual([]);
  });
});
