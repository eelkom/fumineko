import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";

vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));

afterEach(cleanup);

describe("앱의 오늘 화면 머리", () => {
  it("AC-1 언어 버튼이 없다. 언어는 설정의 언어 행에서 바꾼다", async () => {
    renderToday(createMemoryRepository(), new Date(2026, 10, 24, 9));
    expect(await screen.findByRole("heading", { name: "11월 24일 화요일" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^언어 바꾸기/ })).toBeNull();
  });
});
