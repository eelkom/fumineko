import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/platform/analytics", () => ({ analytics: { track } }));

const evening = new Date(2026, 10, 24, 21);
beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  track.mockClear();
});

const replyEvents = () => track.mock.calls.filter(([name]) => name === "reply_opened");

describe("AC-4 답장을 연 봉투마다 reply_opened를 한 번 남긴다", () => {
  it("AC-4 첫 봉투의 답장을 열면 recorded_days 1이 남고, 닫았다 다시 열거나 다시 그려도 더 남지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(replyEvents()).toEqual([]);

    await user.click(await screen.findByRole("button", { name: /^후미의 답장이 왔어요/ }));
    await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
    expect(replyEvents()).toEqual([["reply_opened", { recorded_days: 1 }]]);

    await user.click(await screen.findByRole("button", { name: /다시 펴 보기/ }));
    await screen.findByRole("dialog", { name: /의 답장$/ });
    expect(replyEvents()).toHaveLength(1);
  });
});
