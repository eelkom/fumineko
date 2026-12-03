import { expect, type Page } from "@playwright/test";

/**
 * 화면이 준비되기를 기다린다. 지금은 첫 방문에도 환영 장이 없어 바로 오늘 화면이지만,
 * 시작하기 버튼이 있는 빌드에서도 같은 테스트가 돌도록 버튼이 보일 때만 누른다.
 */
export async function ready(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const start = page.getByRole("button", { name: /^(시작하기|Get started|はじめる)$/ });
  if (await start.isVisible()) {
    await start.click();
    await expect(start).toBeHidden();
  }
}

/** 나타나는 모션 도중에는 색이 섞여 보이므로, 접근성 검사 전에 끝나기를 기다린다(무한 반복 동작은 빼고) */
export const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
