import { expect, test } from "@playwright/test";
import { SITE_URL } from "../playwright.config";
import { ready } from "./welcome";

// 분석 키와 오류 수집 DSN이 없는 배포 빌드(E2E는 둘을 비우고 빌드한다)에서는 PostHog·Sentry SDK도 바깥 요청도 나가지 않는지 지킨다
test("AC-3 분석 키와 오류 수집 DSN이 없으면 기록하고 화면을 옮겨도 이 사이트 밖으로 요청이 나가지 않는다", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("data:") && new URL(r.url()).origin !== SITE_URL) outside.push(r.url());
  });
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill("비밀 산책 코스");
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeVisible();
  await page.getByRole("link", { name: "후미", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(outside).toEqual([]);
});

test("공유 쪽지 AC-5 키가 없으면 공유 쪽지 페이지를 열고 앱으로 들어가도 이 사이트 밖으로 요청이 나가지 않는다", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("data:") && new URL(r.url()).origin !== SITE_URL) outside.push(r.url());
  });
  await page.goto("/ko/n/c01");
  await page.getByRole("link", { name: "나도 오늘 기록하기" }).click();
  await expect(page).toHaveURL(/\/ko\/app$/);
  await ready(page);
  expect(outside).toEqual([]);
});
