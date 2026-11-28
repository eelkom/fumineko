import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("AC-1 첫 방문은 환영 장 없이 오늘 화면이고, 후미가 말풍선으로 인사하며 선물 마디 두 개가 있다", async ({ page }) => {
  await page.goto("/ko/app");
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  const bubble = stage.getByText(/어서 와\.\s*마디 두 개는 선물이야\./);
  await expect(bubble).toBeVisible();
  // 말풍선은 무대 하늘 안, 후미 머리 높이에 뜬다. 위치 계산이 깨지면 무대 아래 글 위로 떨어진다
  // 머리는 무대 아래 끝에서 100px쯤 위라, 아래 끝과 60px 넘게 떨어져 있으면 땅이나 무대 밖이 아니다
  const MIN_GAP_ABOVE_STAGE_BOTTOM = 60;
  const bubbleBox = await bubble.boundingBox();
  const stageBox = await stage.boundingBox();
  if (!bubbleBox || !stageBox) throw new Error("말풍선이나 무대가 화면에 없다");
  expect(bubbleBox.y).toBeGreaterThanOrEqual(stageBox.y);
  expect(bubbleBox.y + bubbleBox.height).toBeLessThan(stageBox.y + stageBox.height - MIN_GAP_ABOVE_STAGE_BOTTOM);
  await expect(stage.getByText("허리 10cm")).toBeVisible();
  await expect(page.getByRole("button", { name: "시작하기" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("AC-2 AC-3 첫 답장 시트에서 서명을 누르면 이름 칸이 열리고, 정한 이름은 서명에 쓰이며 어떤 요청에도 실리지 않는다", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/ko/app");
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await sheet.getByRole("button", { name: "후미 이름 지어 주기" }).click();
  const field = sheet.getByRole("textbox", { name: "새 이름" });
  await expect(field).toBeVisible();
  await field.fill("콩이");
  await sheet.getByRole("button", { name: "정하기" }).click();
  const named = page.getByRole("dialog", { name: "콩이의 답장" });
  await expect(named.getByText("콩이", { exact: true })).toBeVisible();
  await expect(named.getByRole("textbox")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: /콩이의 답장이 왔어요/ }).click();
  await expect(page.getByRole("dialog", { name: "콩이의 답장" }).getByRole("textbox")).toHaveCount(0);
  expect(sent.filter((s) => s.includes("콩이") || s.includes(encodeURIComponent("콩이")))).toEqual([]);
});

test("AC-2 건너뛰면 후미로 남는다", async ({ page }) => {
  await page.goto("/ko/app");
  await page.getByRole("radio", { name: "별로야" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await sheet.getByRole("button", { name: "후미 이름 지어 주기" }).click();
  await sheet.getByRole("button", { name: "건너뛰기" }).click();
  await expect(sheet.getByRole("textbox")).toHaveCount(0);
  await expect(sheet.getByText("후미", { exact: true })).toBeVisible();
});
