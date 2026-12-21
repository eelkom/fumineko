import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

const JA_FONTS = ["Hachi Maru Pop", "Noto Sans JP"];

/** 문서에 선언된 일본어 글꼴과 그 CSS 변수. 변수가 비면 공유 카드가 다른 글꼴로 그려진다 */
const jaFontsOn = (page: Page) =>
  page.evaluate((jaFonts) => {
    const first = (families: string) => families.split(",")[0]!.trim().replace(/["']/g, "");
    const declared = [...document.fonts].map((f) => first(f.family));
    const root = getComputedStyle(document.documentElement);
    return {
      declared: jaFonts.filter((font) => declared.includes(font)),
      variables: ["--font-hachi-maru-pop", "--font-noto-sans-jp"].map((name) => first(root.getPropertyValue(name))),
    };
  }, JA_FONTS);

const WITHOUT_JA = { declared: [], variables: ["", ""] };
const WITH_JA = { declared: JA_FONTS, variables: JA_FONTS };

/** 오늘 화면을 열어 후미의 말풍선이 쓰는 첫 글꼴과, 그 글꼴을 실제로 받았는지 본다 */
async function handOnToday(page: Page, lang: string) {
  await page.goto(`/${lang}/app`);
  await ready(page);
  // 말풍선은 무대의 문단 가운데 후미로 이어지는 점(aria-hidden 그림)을 바로 아래 품은 것이다
  const bubble = page.locator("section p:has(> span):has(> svg[aria-hidden='true'])");
  await expect(bubble).toBeVisible();
  return bubble.evaluate(async (el) => {
    const first = (families: string) => families.split(",")[0]!.trim().replace(/["']/g, "");
    await document.fonts.ready;
    const hand = first(getComputedStyle(el).fontFamily);
    return { hand, loaded: [...document.fonts].some((f) => first(f.family) === hand && f.status === "loaded") };
  });
}

test("AC-3 언어마다 후미의 말을 그 언어의 손글씨로 쓰고, 일본어 글꼴 선언은 일본어 화면에만 있다", async ({ page }) => {
  for (const [lang, hand, ja] of [
    ["ko", "Gaegu", WITHOUT_JA],
    ["en", "Gaegu", WITHOUT_JA],
    ["ja", "Hachi Maru Pop", WITH_JA],
  ] as const) {
    expect(await handOnToday(page, lang), lang).toEqual({ hand, loaded: true });
    expect(await jaFontsOn(page), lang).toEqual(ja);
  }
});

test("AC-4 언어 시트로 한국어에서 일본어로, 다시 한국어로 바꾸면 옮겨 간 화면이 그 언어의 글꼴로 나온다", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // 설정의 언어 시트는 웹과 앱에 모두 있다(오늘 화면 머리의 언어 버튼은 웹에만 있다)
  await page.goto("/ko/app/me/settings");
  await ready(page);
  await page.getByRole("region", { name: "언어" }).getByRole("button", { name: "언어 한국어" }).click();
  await page.getByRole("dialog", { name: "언어" }).getByRole("link", { name: "日本語" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await ready(page);
  expect(await jaFontsOn(page)).toEqual(WITH_JA);
  expect(await handOnToday(page, "ja")).toEqual({ hand: "Hachi Maru Pop", loaded: true });

  await page.goto("/ja/app/me/settings");
  await ready(page);
  await page.getByRole("region", { name: "言語" }).getByRole("button", { name: "言語 日本語" }).click();
  await page.getByRole("dialog", { name: "言語" }).getByRole("link", { name: "한국어" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await ready(page);
  expect(await jaFontsOn(page)).toEqual(WITHOUT_JA);
  expect(await handOnToday(page, "ko")).toEqual({ hand: "Gaegu", loaded: true });
  expect(errors).toEqual([]);
});
