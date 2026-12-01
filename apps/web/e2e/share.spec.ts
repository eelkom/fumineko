import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

async function recordAndShare(page: Page, lang: string, moodName: string, recordName: string, noteName: RegExp, shareName: string) {
  await page.goto(`/${lang}/app`);
  await ready(page);
  await page.getByRole("radio", { name: moodName }).check();
  await page.getByRole("button", { name: recordName }).click();
  await page.getByRole("button", { name: noteName }).click();
  await page.getByRole("button", { name: shareName }).click();
}

/**
 * next/font의 대체 글꼴은 local(Arial)을 가리킨다. 없는 글꼴로 바꿔 Arial이 없는 기기(Linux, Android)를 흉내 낸다.
 * 바꾼 횟수를 돌려준다. 0이면 CSS 형식이 바뀌어 흉내가 빠진 것이라, Arial이 있는 기기에서는 버그가 돌아와도 통과한다
 */
async function hideArialFromCss(page: Page): Promise<() => number> {
  let replaced = 0;
  await page.route("**/*.css", async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    replaced += css.split("local(Arial)").length - 1;
    await route.fulfill({ response, body: css.replaceAll("local(Arial)", 'local("No Such Font")') });
  });
  return () => replaced;
}

test("AC-1 AC-3 편지 시트에서 친구에게 건네기로 카드를 만들면 기본으로 한 줄과 기분이 빠지고, 두 비율 모두 쪽지가 카드 안에 든다", async ({ page }) => {
  await recordAndShare(page, "ko", "좋아", "후미에게 보내기", /답장이 왔어요/, "친구에게 건네기");
  const panel = page.getByRole("region", { name: "쪽지 카드 만들기" });
  await expect(panel.getByRole("switch", { name: "기분 넣기" })).toHaveAttribute("aria-checked", "false");
  const preview = panel.getByRole("img", { name: /쪽지 카드 미리보기/ });
  await expect(preview).toHaveAttribute("data-ratio", "story");
  await expect(preview).toHaveAttribute("data-fits", "true");
  await expect(preview).toHaveAttribute("data-font", "--font-gaegu");
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  await panel.getByRole("radio", { name: "피드 4:5" }).check();
  await expect(preview).toHaveAttribute("data-ratio", "feed");
  await expect(preview).toHaveAttribute("data-fits", "true");
  const size = await preview.evaluate((img: HTMLImageElement) => new Promise<number[]>((r) => (img.complete && img.naturalWidth ? r([img.naturalWidth, img.naturalHeight]) : (img.onload = () => r([img.naturalWidth, img.naturalHeight])))));
  expect(size).toEqual([1080, 1350]);
});

test("AC-3 AC-6 일본어 엽서는 답장을 일본어 손글씨(클레 원)로 그린다", async ({ page }) => {
  await recordAndShare(page, "ja", "いい感じ", "ポストに入れる", /返事が届きました/, "友だちに渡す");
  const preview = page.getByRole("img", { name: /返事カードのプレビュー/ });
  await expect(preview).toHaveAttribute("data-font", "--font-klee-one");
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  await expect(preview).toHaveAttribute("data-fits", "true");
});

test("AC-3 AC-6 영어 엽서는 답장을 손글씨(개구)로 그린다", async ({ page }) => {
  await recordAndShare(page, "en", "Good", "Send to Fumi", /A reply from .* is here/, "Pass to a friend");
  const preview = page.getByRole("img", { name: /Preview of the note card/ });
  await expect(preview).toHaveAttribute("data-font", "--font-gaegu");
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  await expect(preview).toHaveAttribute("data-fits", "true");
});

test("AC-3 Arial이 없는 기기에서도 엽서를 손글씨로 만든다", async ({ page }) => {
  const replaced = await hideArialFromCss(page);
  await recordAndShare(page, "ko", "좋아", "후미에게 보내기", /답장이 왔어요/, "친구에게 건네기");
  expect(replaced()).toBeGreaterThan(0);
  const preview = page.getByRole("img", { name: /쪽지 카드 미리보기/ });
  await expect(preview).toHaveAttribute("data-font", "--font-gaegu");
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  await expect(preview).toHaveAttribute("data-fits", "true");
});

test("AC-2 쪽지 링크는 미리보기 이미지를 가지고, 나도 오늘 기록하기로 웹 앱에 들어간다", async ({ page, request }) => {
  await page.goto("/ko/n/c01");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("오늘도 수고했어.");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "후미의 쪽지");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toBeTruthy();
  const image = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
  await page.getByRole("link", { name: "나도 오늘 기록하기" }).click();
  await expect(page).toHaveURL(/\/ko\/app$/);
  expect((await request.get("/ko/n/nope")).status()).toBe(404);
});

test("AC-6 첫 쪽지도 공유 링크와 미리보기 이미지가 있다", async ({ page, request }) => {
  await page.goto("/ko/n/first");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("첫 편지 잘 받았어. 1년 뒤 오늘, 너한테 다시 갖다줄게.");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  const image = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(image.status()).toBe(200);
});
