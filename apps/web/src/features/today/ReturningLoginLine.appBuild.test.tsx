import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import { renderToday } from "./testUtils";

// 앱(Capacitor) 빌드의 화면
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
afterEach(cleanup);

describe("앱의 전에 쓰던 기록 불러오기", () => {
  it("AC-2 누르면 Apple과 Google을 고르는 창이 열린다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, new Date(2026, 11, 9, 21), (s) => fakeSync(s, repo).sync);
    await userEvent.click(await screen.findByRole("button", { name: "전에 쓰던 기록이 있어요" }));
    expect(await screen.findByRole("dialog", { name: "어떤 계정으로 로그인할까요?" })).toBeTruthy();
  });
});
