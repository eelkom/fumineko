import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ready } from "./welcome";

test("AC-1 375×812에서 위기 표현을 남기면 쪽지 대신 안내 카드가 스크롤 없이 보이고 axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "힘들어" }).check();
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill("오늘은 정말 사라지고 싶다");
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  const card = page.getByRole("region", { name: "힘들 때 연락할 곳" });
  await expect(card.getByText("혼자 견디지 않아도 돼요.", { exact: false })).toBeInViewport();
  await expect(card.getByRole("link", { name: "109에 전화하기" })).toHaveAttribute("href", "tel:109");
  await expect(card.getByText("오늘은 곁에 있을게.")).toBeVisible();
  await expect(page.getByRole("region", { name: "오늘의 쪽지" })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("AC-4 마이페이지에는 언제나 힘들 때 메뉴가 있고, 언어에 맞는 연락처를 보인다", async ({ page }) => {
  await page.goto("/ko/app/me");
  await ready(page);
  await expect(page.getByRole("region", { name: "힘들 때" }).getByRole("link", { name: "109에 전화하기" })).toBeVisible();
  await page.goto("/ja/app/me");
  await ready(page);
  await expect(page.getByRole("region", { name: "つらいとき" }).getByRole("link", { name: "0120-279-338に電話する" })).toBeVisible();
  await page.goto("/en/app/me");
  await ready(page);
  await expect(page.getByRole("region", { name: "When things are hard" }).getByRole("link", { name: "Text 988" })).toBeVisible();
});
