import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

/**
 * 확정 시안의 배치 규칙을 실제 브라우저에서 잰다. 눈으로 봐야 알던 어긋남(머리와 목, 다리와 요일 열, 무대 밖으로 잘린 귀)을 수치로 막는다.
 * 요일마다 머리와 다리가 서는 열이 달라지므로 시계를 한 주 동안 하루씩 옮겨 본다.
 */
const WIDTHS = [320, 375, 430];
/** 2026-11-22(일)부터 하루씩. 낮 12시라 시간대 경계에 걸리지 않는다 */
const WEEK = Array.from({ length: 7 }, (_, i) => ({ label: `11-${22 + i}`, at: new Date(`2026-11-${22 + i}T12:00:00+09:00`) }));
const TOLERANCE = 1;

const HEAD_BOX = 'svg[viewBox="171.5 0 92 72"]';
const LEGS_BOX = 'svg[viewBox="171.5 311.7 128 36"]';

/** 월간 담장의 가로 가운데들: 오늘 요일 열, 목, 머리 모양, 두 다리 */
async function wallCenters(page: Page) {
  return page.evaluate(
    ({ headBox, legsBox }) => {
      const mid = (r: DOMRect) => r.left + r.width / 2;
      const union = (els: Element[]) => {
        const rs = els.map((e) => e.getBoundingClientRect());
        const left = Math.min(...rs.map((r) => r.left));
        const right = Math.max(...rs.map((r) => r.right));
        return (left + right) / 2;
      };
      const head = document.querySelector(headBox)!;
      const legs = document.querySelector(legsBox)!;
      // CSS 모듈 이름은 원래 클래스 이름을 품는다
      const cap = document.querySelector("[class*='weekdayToday']")!;
      return {
        column: mid(cap.getBoundingClientRect()),
        neck: mid(head.querySelector("path")!.getBoundingClientRect()),
        head: union([...head.querySelectorAll('[data-mark="head"]')]),
        legs: union([...legs.querySelectorAll("[data-leg] > path:first-child")]),
      };
    },
    { headBox: HEAD_BOX, legsBox: LEGS_BOX },
  );
}

test("AC-4 월간 담장 후미의 머리, 목, 다리가 요일마다 오늘 열 가운데에 선다", async ({ page }) => {
  // 화면 21번 이동이 기본 30초 제한을 넘길 수 있어 세 배로 늘린다
  test.slow();
  await page.clock.setFixedTime(WEEK[0]!.at);
  await page.goto("/ko/app");
  await ready(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const day of WEEK) {
      await page.clock.setFixedTime(day.at);
      await page.goto("/ko/app/report");
      await expect(page.locator(HEAD_BOX).first()).toBeVisible();
      await expect(page.getByRole("article", { name: "11월의 후미" })).toBeVisible();
      const c = await wallCenters(page);
      const where = `${width}px ${day.label}`;
      expect(Math.abs(c.neck - c.column), `${where} 목`).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(c.head - c.neck), `${where} 머리`).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(c.legs - c.column), `${where} 다리`).toBeLessThanOrEqual(TOLERANCE);
    }
  }
});

test("AC-1 AC-2 AC-3 AC-4 어느 페이지도 스크롤바를 그리지 않고 스크롤은 된다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 420 });
  const doc = () => page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth);
  await page.goto("/ko/app");
  await ready(page);
  expect(await doc()).toBe("none");
  // 낮은 창에서 오늘 화면은 창보다 길다. 스크롤바가 없어도 스크롤된다
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.getByRole("button", { name: /KO/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("none");

  // 앱 밖 페이지(약관)도 같다
  await page.goto("/ko/terms");
  expect(await doc()).toBe("none");
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  // 약관의 넓은 표만 옆으로 더 있다는 단서로 얇은 스크롤바를 남긴다
  const wrap = page.locator("[class*='tableWrap']").first();
  expect(await wrap.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("thin");
});

test("날짜 띠의 기분 우표, 쉼 우표, 빈 우표 틀이 한 높이에 선다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  // 24, 26, 28일만 기록한다. 25, 27, 29일은 쉰 날, 30일(오늘)은 기록 전 빈 틀이다
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction(["segments", "entries"], "readwrite");
      for (const d of [24, 26, 28]) {
        const date = `2026-11-${d}`;
        const n = String(d).padStart(12, "0");
        const at = `${date}T12:00:00.000Z`;
        const entryId = `97100000-0000-4000-8000-${n}`;
        tx.objectStore("entries").put({ id: entryId, createdAt: at, updatedAt: at, localDate: date, mood: 4 });
        tx.objectStore("segments").put({ id: `97000000-0000-4000-8000-${n}`, createdAt: at, updatedAt: at, source: "daily_entry", refId: entryId, patternId: "stripe", rarity: "common", earnedLocalDate: date });
      }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
  await page.reload();
  await ready(page);
  const week = page.getByRole("list", { name: "최근 7일" });
  const tops = await week.locator("[data-stamp]").evaluateAll((els) => els.map((e) => ({ kind: e.getAttribute("data-stamp"), top: e.getBoundingClientRect().top })));
  expect(new Set(tops.map((t) => t.kind)).size, JSON.stringify(tops)).toBeGreaterThanOrEqual(3);
  for (const t of tops) expect(Math.abs(t.top - tops[0]!.top), JSON.stringify(tops)).toBeLessThanOrEqual(0.5);
});
