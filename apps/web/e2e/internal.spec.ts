import { expect, test } from "@playwright/test";

const KEY = "app-device:analytics-internal";

// 배포 빌드에서 라우터가 하이드레이션한 뒤에도 내 기기 값이 주소에 남지 않는지 지킨다
for (const [path, value] of [
  ["/ko/terms", "1"],
  ["/ko", "1"],
  ["/ko/app", "1"],
  ["/ko/app", "0"],
] as const) {
  test(`AC-1 AC-2 AC-3 ${path}?internal=${value}로 열면 기기에 기억하고 주소에서 사라지며 다른 검색어와 해시는 남는다`, async ({ page }) => {
    // 랜딩(/ko)은 검색어를 지닌 채 웹 앱으로 넘어간다
    const landed = path === "/ko" ? "/ko/app" : path;
    const clean = new RegExp(`${landed}\\?utm_source=e2e#top$`);
    await page.goto(`${path}?internal=${value}&utm_source=e2e#top`);
    await expect(page).toHaveURL(clean);
    // 라우터가 하이드레이션 뒤에 주소를 다시 쓰지 않는지, 잠시 둔 뒤 한 번 더 본다
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(clean);
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(value);
  });
}
