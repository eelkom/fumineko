import { updateProfile, type Profile } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderMe } from "@/features/me/testUtils";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/ko/app" }));

afterEach(cleanup);
const evening = new Date(2026, 10, 26, 21);
/** 예전에 사용자가 후미에게 "나비"라는 이름을 지어 준 프로필. 옛 기록과 백업에 남아 있을 수 있다 */
const legacyNamed = (): Profile => updateProfile(undefined, { names: { fumi: "나비" }, namePromptDone: true }, clockAt(new Date(2026, 10, 26, 8)));

describe("정해진 캐릭터 이름", () => {
  it("AC-1 AC-3 AC-4 예전에 지어 준 이름이 저장돼 있어도 읽히고, 보내기 버튼과 편지 서명은 후미이며 이름 칸이 없다", async () => {
    renderToday(createMemoryRepository({ profiles: [legacyNamed()] }), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("후미", { selector: "p" })).toBeTruthy();
    expect(within(sheet).queryByRole("button", { name: /이름/ })).toBeNull();
    expect(screen.queryByText(/나비/)).toBeNull();
  });

  it("AC-2 AC-3 후미 탭 머리는 후미이고 이름 짓기 버튼이 없다", async () => {
    renderMe(createMemoryRepository({ profiles: [legacyNamed()] }), evening);
    expect(await screen.findByRole("heading", { level: 1, name: "후미" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /이름/ })).toBeNull();
    expect(screen.queryByText(/나비/)).toBeNull();
  });
});
