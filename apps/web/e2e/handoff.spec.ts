import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ready, settle } from "./welcome";

const instagramIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0.0.0";
const note = "골목 끝 붕어빵";

test("AC-2 AC-3 AC-4 AC-5 앱 안 브라우저의 첫 봉투를 이어받기 링크로 바깥 브라우저에 옮기고, 링크를 다시 열어도 한 번만 들어온다", async ({ browser }, testInfo) => {
  const inApp = await browser.newContext({ userAgent: instagramIphone, hasTouch: true, viewport: { width: 375, height: 812 }, locale: "ko-KR", reducedMotion: "reduce" });
  const page = await inApp.newPage();
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + (r.postData() ?? "")));
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill(note);
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  await expect(page.getByRole("dialog", { name: "후미의 답장" })).toBeVisible();
  await page.keyboard.press("Escape");
  const line = page.getByText("이 창에 남긴 편지는 이 창에만 있어요");
  await expect(line).toBeVisible();
  // E2E 빌드는 로그인이 없어 iPhone 앱 안 브라우저도 첫날 옮기기 안내가 온다(로그인이 있으면 첫날은 권유, 다음 날 옮기기)
  await expect(page.getByText(/^로그인해 두면/)).toBeHidden();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await line.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("move-out-375.png") });
  const safari = await page.getByRole("link", { name: "Safari에서 열기" }).getAttribute("href");
  expect(safari).toMatch(/^x-safari-http:\/\/localhost:\d+\/ko\/app#h=/);
  // 봉투는 # 뒤에만 있어 어떤 요청에도 실리지 않는다
  expect(sent.filter((s) => s.includes(encodeURIComponent(note)) || s.includes(note) || s.includes("#h="))).toEqual([]);
  await inApp.close();

  const outside = await browser.newContext({ locale: "ko-KR", reducedMotion: "reduce" });
  const next = await outside.newPage();
  const link = safari!.replace(/^x-safari-/, "");
  await next.goto(link);
  await ready(next);
  await expect(next.getByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeVisible();
  await expect(next.getByText(note)).toBeVisible();
  expect(new URL(next.url()).hash).toBe("");
  // 같은 링크를 다시 열어도 봉투는 하나다
  await next.goto(link);
  await ready(next);
  await expect(next.getByText(note)).toHaveCount(1);
  const count = await next.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const req = indexedDB.open("app-data");
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    return new Promise<number>((res) => {
      const req = db.transaction("entries").objectStore("entries").count();
      req.onsuccess = () => res(req.result);
    });
  });
  expect(count).toBe(1);
  await outside.close();
});
