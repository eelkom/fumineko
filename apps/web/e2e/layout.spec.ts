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
const LEGS_BOX = 'svg[viewBox="171.5 300 120 46"]';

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
      const cap = document.querySelector("[class*='capToday']")!;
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

test("AC-1 월간 담장 후미의 머리, 목, 다리가 요일마다 오늘 열 가운데에 선다", async ({ page }) => {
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

test("AC-1 주간 작은 무대에서 캐릭터가 위아래로 잘리지 않는다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/ko/app/report?view=week");
    const stage = page.locator("[class*='mini']");
    await expect(stage).toBeVisible();
    // svg 상자가 아니라 그려진 머리(귀 포함)와 다리 끝을 무대와 비교한다. 그림은 svg 밖으로 넘칠 수 있다
    const fit = await stage.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const heads = [...el.querySelectorAll('[data-mark="head"]')].map((m) => m.closest("g")!.getBoundingClientRect());
      const legs = [...el.querySelectorAll("svg[data-character] path")].map((p) => p.getBoundingClientRect()).filter((r) => r.height > 0);
      return { top: Math.min(...heads.map((r) => r.top)) - box.top, bottom: box.bottom - Math.max(...legs.map((r) => r.bottom)) };
    });
    // 잰 상자에는 외곽선 굵기(약 2.7px)가 빠져 있어, 귀가 위끝에 닿아 보이지 않도록 8px 넘게 띄운다
    expect(fit.top, `${width}px 위`).toBeGreaterThanOrEqual(8);
    expect(fit.bottom, `${width}px 아래`).toBeGreaterThanOrEqual(0);
  }
});

test("AC-1 주간 작은 무대는 몸이 길어도 머리가 무대 오른쪽 안에 있다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  // 이번 주에 받은 마디를 열두 개 더 넣는다(선물 마디를 복제해 같은 날 받은 것으로)
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const all = await new Promise<Record<string, unknown>[]>((res) => {
      const r = db.transaction("segments").objectStore("segments").getAll();
      r.onsuccess = () => res(r.result as Record<string, unknown>[]);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction("segments", "readwrite");
      for (let i = 0; i < 12; i++) tx.objectStore("segments").put({ ...all[0], id: `80000000-0000-4000-8000-${String(i).padStart(12, "0")}` });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/ko/app/report?view=week");
  const stage = page.locator("[class*='mini']");
  await expect(stage).toBeVisible();
  const right = await stage.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const heads = [...el.querySelectorAll('[data-mark="head"]')].map((m) => m.closest("g")!.getBoundingClientRect());
    return box.right - Math.max(...heads.map((r) => r.right));
  });
  expect(right).toBeGreaterThanOrEqual(0);
});
