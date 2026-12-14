import { createEntry, createSegment } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/test/clock";
import { renderToday } from "./testUtils";

afterEach(cleanup);
const evening = new Date(2026, 11, 13, 21);
const card = () => screen.queryByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });

async function sendAndReadReply(mood = "좋아") {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
  await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
  return user;
}

describe("첫 답장 뒤 단골 카드", () => {
  it("AC-8 첫 답장을 편 뒤 탭 바 위에 카드가 오고, 닫으면 다시 열어도 오지 않는다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    expect(card()).toBeNull();
    const user = await sendAndReadReply();
    const shown = await screen.findByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });
    expect(shown.textContent).toContain("연간은 7일 무료예요.");
    await user.click(within(shown).getByRole("button", { name: "닫기" }));
    await expect.poll(card).toBeNull();
    cleanup();
    renderToday(repo, evening);
    await screen.findByRole("button", { name: /답장이 왔어요|후미의 답장/ }).catch(() => null);
    expect(card()).toBeNull();
  });

  it("AC-8 힘들어를 고른 날에도 숨기지 않고, 단골 혜택 보기는 단골은 앱에서 열려요 시트를 연다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await sendAndReadReply("힘들어");
    const shown = await screen.findByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });
    await user.click(within(shown).getByRole("button", { name: "단골 혜택 보기" }));
    const sheet = await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" });
    expect(card()).toBeNull();
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    await expect.poll(() => screen.queryByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeNull();
    expect(card()).toBeNull();
  });

  it("AC-8 전에 답장을 읽은 적 있는 사람도 다음 날 처음 닫은 답장 뒤 한 번만 온다", async () => {
    const deps = clockAt(new Date(2026, 11, 12, 21));
    const first = createEntry(deps, { mood: 4 });
    const repo = createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })] });
    renderToday(repo, evening);
    await sendAndReadReply();
    expect(await screen.findByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" })).toBeTruthy();
  });

  it("AC-8 카드를 닫은 것을 저장하지 못해도 카드는 바로 걷히고 화면은 그대로다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    const user = await sendAndReadReply();
    const shown = await screen.findByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });
    const write = repo.write.bind(repo);
    repo.write = async (records) => {
      if (records.profiles) throw new Error("boom");
      return write(records);
    };
    await user.click(within(shown).getByRole("button", { name: "닫기" }));
    expect(card()).toBeNull();
  });
});
