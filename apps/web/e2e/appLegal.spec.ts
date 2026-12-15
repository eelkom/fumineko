import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { settle } from "./welcome";

// 앱용 정적 빌드에서만 돈다(`e2e:app`). 웹에 없다는 것은 legal.spec이 본다
test.skip(process.env.E2E_BUILD !== "app", "앱 빌드에서만 본다");

test("운영자 정보 AC-1 앱의 이용약관 맨 끝에 운영자 정보 표가 세 언어로 있다", async ({ page }) => {
  for (const [lang, title, name] of [["ko", "운영자 정보", "싱크런 랩스"], ["en", "Operator information", "SyncRun Labs"], ["ja", "運営者情報", "SyncRun Labs"]] as const) {
    await page.goto(`/${lang}/terms/`);
    await expect(page.getByRole("heading", { level: 2 }).last()).toHaveText(title);
    const table = page.getByRole("table").last();
    await expect(table).toContainText(name);
    await expect(table).toContainText("656-09-03142");
    await expect(table.getByRole("link", { name: "contact@fumineko.com" })).toBeVisible();
  }
  await settle(page);
  // 앱 빌드는 앱처럼 보이게 화면 확대를 일부러 막는다(app/viewport.ts). 그 규칙 하나만 뺀다
  expect((await new AxeBuilder({ page }).disableRules(["meta-viewport"]).analyze()).violations).toEqual([]);
});

test("운영자 정보 AC-3 앱에서도 처리방침과 회원탈퇴 안내에는 사업자 정보가 없다", async ({ request }) => {
  for (const lang of ["ko", "en", "ja"]) {
    for (const path of ["privacy", "account/delete"]) {
      const res = await request.get(`/${lang}/${path}/`);
      expect(res.ok()).toBe(true);
      expect(await res.text(), `${lang}/${path}`).not.toMatch(/656-09-03142|싱크런|SyncRun|이창목|Changmok|대학로8길|Daehak-ro|大学路|통신판매|Mail-order|通信販売/);
    }
  }
});
