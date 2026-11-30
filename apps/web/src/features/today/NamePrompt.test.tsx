import { petName, updateProfile } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/ko/app" }));
const reported = vi.hoisted(() => [] as unknown[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: unknown) => reported.push(e) }));

afterEach(cleanup);
const evening = new Date(2026, 10, 26, 21);

async function recordAndOpen(mood = "좋아") {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
  await user.click(await screen.findByRole("button", { name: "후미 이름 지어 주기" }));
  return user;
}

describe("첫 쪽지 뒤 이름 정하기", () => {
  // 프로필은 그날 아침에 만들었다. 시계가 고정이라 같은 시각에 고치면 병합 규칙이 어느 쪽을 남길지 테스트가 정하지 못한다
  const named = () => createMemoryRepository({ profiles: [updateProfile(undefined, {}, clockAt(new Date(2026, 10, 26, 8)))] });

  it("AC-2 답장을 펴기 전에는 이름 칸이 없고, 편지 시트에서 서명을 누르면 보인다", async () => {
    renderToday(named(), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await screen.findByRole("button", { name: /답장이 왔어요/ });
    expect(screen.queryByRole("textbox", { name: "새 이름" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /답장이 왔어요/ }));
    const sheet = await screen.findByRole("dialog", { name: "후미의 답장" });
    expect(within(sheet).queryByRole("textbox", { name: "새 이름" })).toBeNull();
    await user.click(within(sheet).getByRole("button", { name: "후미 이름 지어 주기" }));
    expect(within(sheet).getByRole("textbox", { name: "새 이름" })).toBeTruthy();
  });

  it("AC-2 건너뛰면 후미로 남고 이름 칸이 다시 보이지 않는다", async () => {
    const repo = named();
    const store = renderToday(repo, evening);
    const user = await recordAndOpen();
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "새 이름" })).toBeNull(), { timeout: 3000 });
    expect(petName(store.getState().profiles, "fumi")).toBeNull();
    expect(screen.getByText("후미", { selector: "p" })).toBeTruthy();
  });

  it("AC-3 정한 이름이 쪽지 서명에 쓰이고, 저장에 실패해도 오류 보고에 이름이 실리지 않는다", async () => {
    const repo = named();
    renderToday(repo, evening);
    const user = await recordAndOpen();
    await user.type(screen.getByRole("textbox", { name: "새 이름" }), "  콩이  ");
    await user.click(screen.getByRole("button", { name: "정하기" }));
    expect(await screen.findByText("콩이", { selector: "p" }, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "새 이름" })).toBeNull();

    cleanup();
    reported.length = 0;
    const failing = named();
    const store = renderToday(failing, evening);
    const user2 = await recordAndOpen();
    failing.write = () => Promise.reject(new Error("quota exceeded"));
    await user2.type(screen.getByRole("textbox", { name: "새 이름" }), "콩이");
    await user2.click(screen.getByRole("button", { name: "정하기" }));
    await waitFor(() => expect(reported).toHaveLength(1), { timeout: 3000 });
    expect(petName(store.getState().profiles, "fumi")).toBeNull();
    expect(reported.map(String).join(" ")).not.toContain("콩이");
  });
});
