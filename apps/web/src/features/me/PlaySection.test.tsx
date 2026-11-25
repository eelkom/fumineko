import { MOVE_MS, REDUCED_MOVE_MS, SETTLE_MS } from "@nobinobi/pet-geometry";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderMe } from "./testUtils";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => mockReducedMotion(false));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** 저장소를 다 읽을 때까지는 진짜 시계로 기다리고, 그 뒤 동작 시간은 가짜 시계로 돌린다 */
async function openPlay() {
  renderMe(createMemoryRepository(), new Date(2026, 10, 24, 9));
  const group = await screen.findByRole("group", { name: "놀이 동작" });
  vi.useFakeTimers();
  const button = (name: string) => within(group).getByRole("button", { name });
  return { button, buttons: () => within(group).getAllByRole("button") };
}

describe("AC-3 캐릭터와 놀기", () => {
  it("AC-3 누르면 그 동작을 하고, 끝날 때까지 다른 동작은 받지 않으며, 끝나면 다시 누를 수 있다", async () => {
    const { button, buttons } = await openPlay();
    expect(buttons().map((b) => b.textContent)).toEqual(["파도 타기", "기지개", "앞구르기"]);

    fireEvent.click(button("파도 타기"));
    expect(button("파도 타기").getAttribute("aria-pressed")).toBe("true");
    expect(buttons().every((b) => b.getAttribute("aria-disabled") === "true")).toBe(true);
    fireEvent.click(button("기지개"));
    expect(button("기지개").getAttribute("aria-pressed")).toBe("false");

    act(() => vi.advanceTimersByTime(SETTLE_MS + MOVE_MS.surf + 100));
    expect(buttons().map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "false", "false"]);
    expect(buttons().every((b) => !b.hasAttribute("aria-disabled"))).toBe(true);
    fireEvent.click(button("기지개"));
    expect(button("기지개").getAttribute("aria-pressed")).toBe("true");
  });

  it("AC-3 동작 줄이기 설정이면 한 장면만 짧게 보이고 끝난다", async () => {
    mockReducedMotion(true);
    const { button } = await openPlay();
    fireEvent.click(button("앞구르기"));
    expect(button("앞구르기").getAttribute("aria-pressed")).toBe("true");
    act(() => vi.advanceTimersByTime(REDUCED_MOVE_MS + 100));
    expect(button("앞구르기").getAttribute("aria-pressed")).toBe("false");
    expect(REDUCED_MOVE_MS).toBeLessThan(MOVE_MS.roll);
  });
});
