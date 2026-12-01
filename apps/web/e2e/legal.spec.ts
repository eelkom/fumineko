import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ready } from "./welcome";

const PAGES = [
  { path: "/terms", ko: "이용약관", en: "Terms of Service", ja: "利用規約" },
  { path: "/privacy", ko: "개인정보처리방침", en: "Privacy Policy", ja: "プライバシーポリシー" },
  { path: "/account/delete", ko: "회원탈퇴 안내", en: "Deleting your account", ja: "退会について" },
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

test("AC-5 AC-6 웹 앱 첫 화면에는 약관 링크가 없고, 후미 탭 약관과 정책 묶음이 세 페이지로 간다", async ({ page, request }) => {
  const html = await (await request.get("/ko/app")).text();
  expect(html).not.toContain('href="/ko/privacy"');
  expect(html).not.toContain('href="/ko/terms"');

  await page.goto("/ko/app");
  await ready(page);
  await expect(page.locator('a[href="/ko/privacy"], a[href="/ko/terms"]')).toHaveCount(0);

  await page.goto("/ko/app/me/settings");
  await ready(page);
  const policies = page.getByRole("region", { name: "약관과 정책" });
  await expect(policies.getByRole("link")).toHaveCount(3);
  await expect(policies.getByRole("link", { name: "이용약관" })).toHaveAttribute("href", "/ko/terms");
  await expect(policies.getByRole("link", { name: "개인정보처리방침" })).toHaveAttribute("href", "/ko/privacy");
  await expect(policies.getByRole("link", { name: "오픈소스 라이선스" })).toHaveAttribute("href", "/ko/licenses");
});

test("AC-7 오픈소스 라이선스가 세 언어로 로그인 없이 열리고 글꼴과 SIL OFL 1.1 표기가 있다", async ({ page }) => {
  for (const [lang, title] of [["ko", "오픈소스 라이선스"], ["en", "Open source licenses"], ["ja", "オープンソースライセンス"]] as const) {
    await page.goto(`/${lang}/licenses`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    for (const name of ["Gaegu", "Klee One", "Noto Sans KR", "Noto Sans JP", "Inter Tight"]) await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "SIL Open Font License 1.1" })).toHaveAttribute("href", "https://openfontlicense.org");
  }
  await page.goto("/ko/licenses");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
