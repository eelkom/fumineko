import { expect, test } from "@playwright/test";
import { SITE_URL } from "../playwright.config";

// 분석 서비스를 붙이기 전, 배포 빌드에 분석 SDK나 바깥 요청이 섞여 들어오지 않는지 지킨다
test("AC-3 분석 서비스를 붙이기 전에는 기록하고 화면을 옮겨도 이 사이트 밖으로 요청이 나가지 않는다", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("data:") && new URL(r.url()).origin !== SITE_URL) outside.push(r.url());
  });
  await page.goto("/ko/app");
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill("비밀 산책 코스");
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "허리 늘리기 +5cm" }).click();
  await expect(page.getByRole("heading", { name: "오늘의 기록 좋아" })).toBeVisible();
  // 첫 기록은 첫 목표를 넘어 축하 창이 뜬다
  await page.getByRole("dialog").getByRole("button", { name: "계속 늘리기" }).click();
  await page.getByRole("link", { name: "마이페이지" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(outside).toEqual([]);
});
