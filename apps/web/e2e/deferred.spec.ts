import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

/** 이 브라우저 저장소(IndexedDB)에 실제로 쓰인 기록과 마디 수 */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const req = indexedDB.open("app-data");
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    const count = (name: string) =>
      new Promise<number>((res) => {
        const req = db.transaction(name).objectStore(name).count();
        req.onsuccess = () => res(req.result);
      });
    return { entries: await count("entries"), segments: await count("segments") };
  });

test("AC-1 첫 방문에 일주일 예시가 없고, 힘들어를 골라도 1년 뒤 받기가 없으며, 후미 탭에 짝꿍 고르기와 1년 배달 설정, 예시 다시 보기가 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  await expect(stage.getByRole("button", { name: "1번째 마디, 전체 1개" })).toBeAttached();
  await expect(page.getByText(/예시/)).toHaveCount(0);
  await expect(stage.locator("[data-companion]")).toHaveCount(0);
  expect(await stored(page)).toEqual({ entries: 0, segments: 1 });
  await page.getByRole("radio", { name: "힘들어" }).check();
  await expect(page.getByRole("switch", { name: "이 편지도 1년 뒤에 받을래요" })).toHaveCount(0);
  await page.goto("/ko/app/me");
  await ready(page);
  await expect(page.getByRole("heading", { level: 1, name: "후미" })).toBeVisible();
  await expect(page.getByRole("group", { name: "짝꿍" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "1년 배달 받기" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "예시 다시 보기" })).toHaveCount(0);
});
