import { expect, test, type Locator, type Page } from "@playwright/test";
import { ready } from "./welcome";

/** 좋아의 기분 색(--color-mood-4 #f3cd6a) */
const GOOD_MOOD = [0xf3, 0xcd, 0x6a] as const;
/** 색 비교 허용 오차(채널마다). 이미지 보간으로 생기는 작은 차이를 넘긴다 */
const COLOR_TOLERANCE = 6;
/** 마디 몇 개와 우표 하나가 그 색이면 넘는 픽셀 수. 기분 색이 빠진 엽서는 0에 가깝다 */
const MOOD_AREA_MIN = 500;
/** 골목 우체통의 빨강(alleyArt POSTBOX_RED #d9544a) */
const POSTBOX_RED = [0xd9, 0x54, 0x4a] as const;
/** 엽서 그림 면의 우체통 몸통이면 넘는 픽셀 수. 골목이 빠진 엽서에는 목줄과 우표 글자 정도만 남는다 */
const POSTBOX_AREA_MIN = 3000;

/** 미리보기 이미지에서 그 색에 가까운 픽셀 수 */
const pixelsNear = (img: Locator, rgb: readonly [number, number, number]) =>
  img.evaluate(
    async (el: HTMLImageElement, [target, tolerance]) => {
      await el.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: el.naturalWidth, height: el.naturalHeight });
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(el, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if ([0, 1, 2].every((c) => Math.abs(data[i + c]! - target[c]!) < tolerance)) n++;
      return n;
    },
    [rgb, COLOR_TOLERANCE] as const,
  );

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

test("AC-1 AC-3 편지 시트에서 친구에게 건네기로 카드를 만들면 기본으로 한 줄은 빠지고 기분은 늘 들어가며, 두 비율 모두 쪽지가 카드 안에 든다", async ({ page }) => {
  await recordAndShare(page, "ko", "좋아", "후미에게 보내기", /답장이 왔어요/, "친구에게 건네기");
  const panel = page.getByRole("region", { name: "쪽지 카드 만들기" });
  // 기분은 늘 들어가 끄는 스위치가 없다
  await expect(panel.getByRole("switch", { name: "기분 넣기" })).toHaveCount(0);
  const preview = panel.getByRole("img", { name: /쪽지 카드 미리보기/ });
  await expect(preview).toHaveAttribute("data-ratio", "story");
  await expect(preview).toHaveAttribute("data-fits", "true");
  await expect(preview).toHaveAttribute("data-font", "--font-gaegu");
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  // 마디와 오른쪽 위 우표가 좋아의 기분 색으로 그려진다
  expect(await pixelsNear(preview, GOOD_MOOD)).toBeGreaterThan(MOOD_AREA_MIN);
  await panel.getByRole("radio", { name: "피드 3:4" }).check();
  await expect(preview).toHaveAttribute("data-ratio", "feed");
  await expect(preview).toHaveAttribute("data-fits", "true");
  const size = await preview.evaluate((img: HTMLImageElement) => new Promise<number[]>((r) => (img.complete && img.naturalWidth ? r([img.naturalWidth, img.naturalHeight]) : (img.onload = () => r([img.naturalWidth, img.naturalHeight])))));
  expect(size).toEqual([1080, 1440]);
});

test("엽서 그림 면에 골목(우체통)이 후미와 함께 그려진다", async ({ page }) => {
  await recordAndShare(page, "ko", "좋아", "후미에게 보내기", /답장이 왔어요/, "친구에게 건네기");
  const preview = page.getByRole("region", { name: "쪽지 카드 만들기" }).getByRole("img", { name: /쪽지 카드 미리보기/ });
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  const red = await pixelsNear(preview, POSTBOX_RED);
  expect(red).toBeGreaterThan(POSTBOX_AREA_MIN);
});

test("AC-3 AC-6 일본어 엽서는 답장을 일본어 손글씨(하치마루 팝)로 그린다", async ({ page }) => {
  // 엽서에 그린 글자를 모아, 화면에서만 쓰는 줄바꿈 표시가 섞이지 않는지 본다
  await page.addInitScript(() => {
    const drawn: string[] = ((window as unknown as { drawn: string[] }).drawn = []);
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...at) {
      drawn.push(text);
      return fillText.call(this, text, ...at);
    };
  });
  await recordAndShare(page, "ja", "いい感じ", "ポストに入れる", /返事が届きました/, "友だちに渡す");
  const preview = page.getByRole("img", { name: /返事カードのプレビュー/ });
  await expect(preview).toHaveAttribute("data-font", "--font-hachi-maru-pop");
  await expect(preview).toHaveAttribute("data-font-ready", "true");
  await expect(preview).toHaveAttribute("data-fits", "true");
  const drawn = await page.evaluate(() => (window as unknown as { drawn: string[] }).drawn.join(""));
  expect(drawn).toContain("ふみ");
  expect(drawn).not.toContain("\u200b");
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

test("일본어 쪽지 링크의 설명에는 화면에서만 쓰는 줄바꿈 표시가 없다", async ({ page }) => {
  await page.goto("/ja/n/c14");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "そばにいるよ。");
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", "そばにいるよ。");
});

test("AC-6 첫 쪽지도 공유 링크와 미리보기 이미지가 있다", async ({ page, request }) => {
  await page.goto("/ko/n/first");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("첫 편지 잘 받았어. 1년 뒤 오늘, 너한테 다시 갖다줄게.");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  const image = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(image.status()).toBe(200);
});
