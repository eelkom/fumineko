import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("AC-1 첫 방문에만 환영 한 장이 보이고, 넘기면 선물 마디 두 개를 가진 오늘 화면이다", async ({ page }) => {
  await page.goto("/ko/app");
  await expect(page.getByRole("heading", { level: 1, name: "기분 한 번 누르면, 곁에서 한마디 건네요" })).toBeVisible();
  await expect(page.getByText("환영 선물로 마디 두 개(10cm)를 받았어요")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "시작하기" }).click();
  await expect(page.getByText("허리 10cm")).toBeVisible();
  await page.reload();
  await expect(page.getByText("허리 10cm")).toBeVisible();
  await expect(page.getByRole("button", { name: "시작하기" })).toHaveCount(0);
});

test("AC-2 AC-3 첫 쪽지를 펴면 쪽지 아래 이름 칸이 보이고, 정한 이름은 쪽지에 쓰이며 어떤 요청에도 실리지 않는다", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/ko/app");
  await page.getByRole("button", { name: "시작하기" }).click();
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /후미의 쪽지가 왔어요/ }).click();
  const note = page.getByRole("region", { name: "오늘의 쪽지" });
  const field = note.getByRole("textbox", { name: "새 이름" });
  await expect(field).toBeVisible();
  await field.fill("콩이");
  await note.getByRole("button", { name: "정하기" }).click();
  await expect(note.getByText("콩이", { exact: true })).toBeVisible();
  await expect(field).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: /콩이의 쪽지가 왔어요/ }).click();
  await expect(page.getByRole("region", { name: "오늘의 쪽지" }).getByRole("textbox")).toHaveCount(0);
  expect(sent.filter((s) => s.includes("콩이") || s.includes(encodeURIComponent("콩이")))).toEqual([]);
});

test("AC-2 건너뛰면 후미로 남는다", async ({ page }) => {
  await page.goto("/ko/app");
  await page.getByRole("button", { name: "시작하기" }).click();
  await page.getByRole("radio", { name: "별로야" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /후미의 쪽지가 왔어요/ }).click();
  await page.getByRole("button", { name: "건너뛰기" }).click();
  const note = page.getByRole("region", { name: "오늘의 쪽지" });
  await expect(note.getByRole("textbox")).toHaveCount(0);
  await expect(note.getByText("후미", { exact: true })).toBeVisible();
});
