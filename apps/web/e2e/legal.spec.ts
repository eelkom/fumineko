import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "/terms", ko: "이용약관", en: "Terms of Service", ja: "利用規約" },
  { path: "/privacy", ko: "개인정보처리방침", en: "Privacy Policy", ja: "プライバシーポリシー" },
  { path: "/account/delete", ko: "계정 삭제 안내", en: "Deleting your account", ja: "アカウントの削除について" },
] as const;

for (const doc of PAGES) {
  test(`AC-1 ${doc.path}가 세 언어로 열리고 판과 시행일이 보이며, 번역은 한국어판이 정본이라고 밝힌다`, async ({ page }) => {
    await page.goto(`/ko${doc.path}`);
    await expect(page.getByRole("heading", { level: 1, name: doc.ko })).toBeVisible();
    await expect(page.getByText("버전 1.0")).toBeVisible();
    await expect(page.getByText("시행일 2026년 12월 1일")).toBeVisible();
    await expect(page.getByRole("link", { name: "한국어판 보기" })).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.goto(`/en${doc.path}`);
    await expect(page.getByRole("heading", { level: 1, name: doc.en })).toBeVisible();
    await expect(page.getByText("Version 1.0")).toBeVisible();
    await expect(page.getByRole("link", { name: "Read the Korean version" })).toHaveAttribute("href", `/ko${doc.path}`);

    await page.goto(`/ja${doc.path}`);
    await expect(page.getByRole("heading", { level: 1, name: doc.ja })).toBeVisible();
    await expect(page.getByRole("link", { name: "韓国語版を見る" })).toHaveAttribute("href", `/ko${doc.path}`);
  });
}

test("AC-2 처리방침의 문의 메일은 contact@fumineko.com이고 상호는 등록 뒤 적는다고 밝힌다", async ({ page }) => {
  await page.goto("/ko/privacy");
  await expect(page.getByRole("link", { name: "contact@fumineko.com" }).first()).toHaveAttribute("href", "mailto:contact@fumineko.com");
  await expect(page.getByText("사업자 등록 뒤 적습니다").first()).toBeVisible();
});
