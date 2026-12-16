import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { installAppBridge } from "./figma/appBridge";
import { ready, settle } from "./welcome";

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

test("운영자 정보 AC-3 앱에서도 처리방침, 회원탈퇴 안내, 특정상거래법 표기에는 사업자 정보가 없다", async ({ request }) => {
  for (const lang of ["ko", "en", "ja"]) {
    for (const path of ["privacy", "account/delete", "tokushoho"]) {
      const res = await request.get(`/${lang}/${path}/`);
      expect(res.ok()).toBe(true);
      expect(await res.text(), `${lang}/${path}`).not.toMatch(/656-09-03142|싱크런|SyncRun|이창목|Changmok|대학로8길|Daehak-ro|大学路|통신판매|Mail-order|通信販売/);
    }
  }
});

test("앱 약관 링크 AC-1 AC-3 결제 화면에서 누른 약관은 덮여 열리고, 닫으면 고른 요금제 그대로인 결제 화면이 보인다", async ({ page }) => {
  await installAppBridge(page);
  await page.goto("/ko/app/me/");
  await ready(page);
  await page.getByRole("button", { name: "이모티콘 단골에게 열려요" }).click();
  const monthly = page.getByRole("radio", { name: /월간/ });
  await monthly.click();
  for (const name of ["이용약관", "개인정보처리방침"]) {
    await page.getByRole("link", { name }).click();
    const sheet = page.getByRole("dialog", { name });
    const doc = sheet.frameLocator("iframe");
    await expect(doc.getByRole("heading", { level: 1, name })).toBeInViewport();
    expect(page.context().pages()).toHaveLength(1);
    // 목차는 문서 안에서 움직이고, 앱으로 돌아가는 링크와 머리의 뒤로는 문서를 닫는다
    await doc.getByRole("navigation", { name: "목차" }).getByRole("link").nth(2).click();
    await expect(doc.getByRole("heading", { level: 2 }).nth(3)).toBeInViewport();
    if (name === "이용약관") {
      await doc.getByRole("link", { name: "오픈소스 라이선스" }).click();
      await expect(doc.getByRole("heading", { level: 1, name: "오픈소스 라이선스" })).toBeVisible();
    }
    await doc.getByRole("link", { name: "뒤로" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(monthly).toBeChecked();
    await expect(page).toHaveURL(/\/ko\/app\/me\/$/);
  }
});

test("특정상거래법 표기 AC-2 일본어 결제 화면에서 누르면 덮여 열리고, 닫으면 결제 화면이 보인다", async ({ page }) => {
  const name = "特定商取引法に基づく表記";
  await page.setViewportSize({ width: 375, height: 812 });
  await installAppBridge(page);
  await page.goto("/ja/app/me/");
  await ready(page);
  await page.getByRole("button", { name: "7日間無料でためす" }).click();
  const link = page.getByRole("link", { name });
  await expect(link).toBeInViewport({ ratio: 1 });
  await link.click();
  const sheet = page.getByRole("dialog", { name });
  const doc = sheet.frameLocator("iframe");
  await expect(doc.getByRole("heading", { level: 1, name })).toBeInViewport();
  await expect(doc.getByText("ご請求があれば遅滞なく")).toBeVisible();
  await doc.getByRole("link", { name: "戻る", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(link).toBeVisible();
});
