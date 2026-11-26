import { expect, type Page } from "@playwright/test";

/**
 * 화면이 준비되기를 기다리고, 첫 방문이라 환영 한 장이 보이면 넘긴다.
 * 테스트마다 새 브라우저라 오늘 화면을 처음 열면 늘 환영 한 장이 먼저 나온다.
 */
export async function ready(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const start = page.getByRole("button", { name: /^(시작하기|Get started|はじめる)$/ });
  if (await start.isVisible()) {
    await start.click();
    await expect(start).toBeHidden();
  }
}
