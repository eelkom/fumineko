import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

/**
 * 오늘은 2026년 11월 30일. 11월 22일부터 29일까지 매일 기록(좋아)을 넣고 마디를 붙인다.
 * 23일(일주일 전 오늘)에는 회상에 뜰 한 줄이 있고, 모든 날의 답장을 간직해 받은 답장 목록에 모인다
 */
async function seed(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction(["segments", "entries"], "readwrite");
      for (let d = 22; d <= 29; d++) {
        const date = `2026-11-${d}`;
        const n = String(d).padStart(12, "0");
        const at = `${date}T12:00:00.000Z`;
        const entryId = `96100000-0000-4000-8000-${n}`;
        tx.objectStore("entries").put({ id: entryId, createdAt: at, updatedAt: at, localDate: date, mood: 4, noteKept: true, ...(d === 23 ? { note: "바람이 차가워졌다" } : {}) });
        tx.objectStore("segments").put({ id: `96000000-0000-4000-8000-${n}`, createdAt: at, updatedAt: at, source: "daily_entry", refId: entryId, patternId: "stripe", rarity: "common", earnedLocalDate: date });
      }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
  await page.reload();
  await ready(page);
}

/** 열린 그날 시트가 그날(11월 23일 월요일)을 보이고, 전날과 다음 날로 넘긴 뒤 닫힌다 */
async function expectDaySheet(page: Page) {
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "11월 23일 월요일" })).toBeVisible();
  await expect(sheet.getByText("바람이 차가워졌다")).toBeVisible();
  await expect(sheet.getByText("NOTE 11.23")).toBeVisible();
  await sheet.getByRole("button", { name: /다음 날/ }).click();
  await expect(sheet.getByRole("heading", { name: "11월 24일 화요일" })).toBeVisible();
  await sheet.getByRole("button", { name: /전날/ }).click();
  await sheet.getByRole("button", { name: /전날/ }).click();
  await expect(sheet.getByRole("heading", { name: "11월 22일 일요일" })).toBeVisible();
  // 첫 기록 날에서는 전날이 자리를 지킨 채 막힌다
  await expect(sheet.getByRole("button", { name: /전날/ })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("AC-5 날짜 띠, 회상, 돌아보기 그날 기록 보기, 받은 답장, 보낸 봉투 다섯 곳이 같은 그날 시트를 열고 전날 다음 날로 넘긴다", async ({ page }) => {
  await seed(page);

  // 1. 날짜 띠의 지난 날(띠는 24일부터라 24일을 열고 전날로 23일에 간다)
  await page.getByRole("list", { name: "최근 7일" }).getByRole("button", { name: /11월 24일/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "11월 24일 화요일" })).toBeVisible();
  await sheet.getByRole("button", { name: /전날/ }).click();
  await expect(sheet.getByText("일주일 전 오늘")).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expectDaySheet(page);

  // 2. 회상
  await page.getByRole("button", { name: /일주일 전 오늘/ }).click();
  await expectDaySheet(page);

  // 3. 돌아보기 달력 칸을 고른 뒤 그날 기록 보기
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "돌아보기" }).click();
  await page.getByRole("button", { name: /11월 23일 월요일/ }).click();
  await page.getByRole("button", { name: "그날 기록 보기" }).click();
  await expectDaySheet(page);

  // 4. 받은 답장 목록
  await page.goto("/ko/app/me/replies");
  await page.getByRole("button", { name: /11월 23일 월요일/ }).click();
  await expectDaySheet(page);

  // 5. 보낸 봉투 목록
  await page.goto("/ko/app/me/envelopes");
  await page.getByRole("button", { name: /23일 월/ }).click();
  await expectDaySheet(page);
});

test("지난 답장은 그날 시트에서 친구에게 건네는 엽서 화면으로 바뀌고 Esc로 닫힌다", async ({ page }) => {
  await seed(page);
  await page.goto("/ko/app/me/replies");
  await page.getByRole("button", { name: /11월 23일 월요일/ }).click();
  const day = page.getByRole("dialog", { name: "11월 23일 월요일" });
  await day.getByRole("button", { name: "친구에게 건네기" }).click();
  const share = page.getByRole("dialog", { name: "친구에게 건네기" });
  await expect(share.getByRole("radiogroup", { name: "카드 비율" })).toBeVisible();
  await expect(share.getByRole("heading", { name: "친구에게 건네기" })).toBeFocused();
  await expect(share.getByRole("button", { name: /전날/ })).toHaveCount(0);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
