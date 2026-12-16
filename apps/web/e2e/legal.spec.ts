import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ready, settle } from "./welcome";

const PAGES = [
  { path: "/terms", ko: "이용약관", en: "Terms of Service", ja: "利用規約", version: "1.0", date: "2026년 12월 1일" },
  { path: "/privacy", ko: "개인정보처리방침", en: "Privacy Policy", ja: "プライバシーポリシー", version: "1.0", date: "2026년 12월 1일" },
  { path: "/account/delete", ko: "회원탈퇴 안내", en: "Deleting your account", ja: "退会について", version: "1.0", date: "2026년 12월 1일" },
  { path: "/tokushoho", ko: "특정상거래법에 따른 표기", en: "Notice under Japan's Specified Commercial Transactions Act", ja: "特定商取引法に基づく表記", version: "1.0", date: "2026년 12월 16일" },
] as const;

for (const doc of PAGES) {
  test(`AC-1 ${doc.path}가 세 언어로 열리고 판과 시행일이 보이며, 번역은 한국어판이 정본이라고 밝힌다`, async ({ page }) => {
    await page.goto(`/ko${doc.path}`);
    await expect(page.getByRole("heading", { level: 1, name: doc.ko })).toBeVisible();
    await expect(page.getByText(`버전 ${doc.version}`)).toBeVisible();
    await expect(page.getByText(`시행일 ${doc.date}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "한국어판 보기" })).toHaveCount(0);
    await settle(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.goto(`/en${doc.path}`);
    await expect(page.getByRole("heading", { level: 1, name: doc.en })).toBeVisible();
    await expect(page.getByText(`Version ${doc.version}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Read the Korean version" })).toHaveAttribute("href", `/ko${doc.path}`);

    await page.goto(`/ja${doc.path}`);
    await expect(page.getByRole("heading", { level: 1, name: doc.ja })).toBeVisible();
    await expect(page.getByRole("link", { name: "韓国語版を見る" })).toHaveAttribute("href", `/ko${doc.path}`);
  });
}

test("AC-2 처리방침의 문의 메일은 contact@fumineko.com이고 보호책임자는 담당으로 적으며 상호는 보이지 않는다", async ({ page }) => {
  await page.goto("/ko/privacy");
  await expect(page.getByRole("link", { name: "contact@fumineko.com" }).first()).toHaveAttribute("href", "mailto:contact@fumineko.com");
  await expect(page.getByText("개인정보 보호 담당")).toBeVisible();
  await expect(page.getByText("싱크런 랩스")).toHaveCount(0);
});

test("운영자 정보 AC-3 웹의 문서들은 받은 HTML 전체에 사업자 정보가 없다", async ({ request }) => {
  for (const lang of ["ko", "en", "ja"]) {
    for (const doc of PAGES) {
      const res = await request.get(`/${lang}${doc.path}`);
      expect(res.ok()).toBe(true);
      expect(await res.text(), `${lang}${doc.path}`).not.toMatch(/656-09-03142|싱크런|SyncRun|이창목|Changmok|대학로8길|Daehak-ro|大学路|통신판매|Mail-order|通信販売/);
    }
  }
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
    for (const name of ["Gaegu", "Hachi Maru Pop", "Noto Sans KR", "Noto Sans JP", "Inter Tight"]) await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "SIL Open Font License 1.1" })).toHaveAttribute("href", "https://openfontlicense.org");
  }
  await page.goto("/ko/licenses");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("AC-7 약관 페이지는 머리에 설정으로 가는 뒤로와 제목이 있고, 목차 링크를 누르면 그 조로 간다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/terms");
  // 머리는 main 안에 있어 banner 영역이 아니다
  const head = page.locator("main > header").filter({ has: page.getByRole("heading", { level: 1, name: "이용약관" }) });
  await expect(head.getByRole("link", { name: "뒤로" })).toHaveAttribute("href", "/ko/app/me/settings");

  const toc = page.getByRole("navigation", { name: "목차" });
  const items = toc.getByRole("link");
  expect(await items.count()).toBeGreaterThan(3);
  // 목차 항목의 글은 조 제목과 같다
  const second = items.nth(1);
  const name = (await second.textContent()) ?? "";
  await second.click();
  await expect(page).toHaveURL(/#s2$/);
  const target = page.getByRole("heading", { level: 2, name, exact: true });
  await expect(target).toHaveAttribute("id", "s2");
  await expect(target).toBeInViewport();
  // 붙어 있는 머리가 조 제목을 가리지 않는다
  const [headBox, targetBox] = await Promise.all([head.boundingBox(), target.boundingBox()]);
  expect(targetBox!.y).toBeGreaterThanOrEqual(headBox!.y + headBox!.height);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // 처리방침과 회원탈퇴 안내도 같은 목차가 있다
  for (const path of ["/ko/privacy", "/ko/account/delete"]) {
    await page.goto(path);
    expect(await page.getByRole("navigation", { name: "목차" }).getByRole("link").count()).toBeGreaterThan(0);
  }

  // 조가 없는 오픈소스 라이선스는 머리만 있다
  await page.goto("/ko/licenses");
  await expect(page.getByRole("link", { name: "뒤로" })).toHaveAttribute("href", "/ko/app/me/settings");
  await expect(page.getByRole("navigation", { name: "목차" })).toHaveCount(0);
});
