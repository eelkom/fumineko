import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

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

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
test.skip("AC-1 AC-2 AC-3 첫 방문은 예시 일주일과 표시 줄이 보이고, 저장소에는 선물 마디만 있으며 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  await expect(page.getByText("지난 일주일은 예시예요. 첫 봉투부터 내 기록이 쌓여요.")).toBeVisible();
  await expect(stage.getByText("허리 5cm")).toBeVisible();
  await expect(stage.getByRole("button", { name: "예시 마디 6" })).toBeAttached();
  await expect(stage.getByRole("button", { name: "1번째 마디, 전체 1개" })).toBeAttached();
  expect(await stored(page)).toEqual({ entries: 0, segments: 1 });
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
test.skip("AC-4 첫 봉투를 보내고 첫 답장 시트를 닫으면 예시가 걷히고, 다시 열어도 돌아오지 않는다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByText(/지난 일주일은 예시예요/)).toBeVisible();
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  // 시트가 열린 동안 뒤 화면은 그대로이고, 닫는 순간 걷힌다
  await expect(page.getByRole("dialog", { name: /의 답장$/ })).toBeVisible();
  await expect(page.getByText(/지난 일주일은 예시예요/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/지난 일주일은 예시예요/)).toHaveCount(0);
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  await expect(stage.getByRole("button", { name: "2번째 마디, 전체 2개" })).toBeAttached();
  expect(await stored(page)).toEqual({ entries: 1, segments: 2 });
  await page.reload();
  await ready(page);
  await expect(page.getByRole("region", { name: "지금까지 자란 허리" }).getByText("허리 10cm")).toBeVisible();
  await expect(page.getByText(/지난 일주일은 예시예요/)).toHaveCount(0);
});

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
test.skip("AC-5 후미 탭의 예시 다시 보기로 오늘 화면에 예시가 돌아오고, 접기로 걷힌다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "그럭저럭" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  await page.keyboard.press("Escape");
  await page.goto("/ko/app/me");
  await ready(page);
  await page.getByRole("link", { name: "예시 다시 보기" }).click();
  await expect(page).toHaveURL(/\/ko\/app$/);
  await expect(page.getByText("예시 일주일을 보고 있어요.")).toBeVisible();
  expect(await stored(page)).toEqual({ entries: 1, segments: 2 });
  await page.getByRole("button", { name: "접기" }).click();
  await expect(page.getByText("예시 일주일을 보고 있어요.")).toHaveCount(0);
});
