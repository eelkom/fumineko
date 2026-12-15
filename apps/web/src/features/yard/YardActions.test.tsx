import { currentProfile, dayPart, emptyYard, lightsAreOff, toLocalDate, updateProfile, type YardState } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider, useAppStore } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { HeartRow } from "./HeartRow";
import { usePetFumi } from "./usePetFumi";
import { YardActions } from "./YardActions";

afterEach(cleanup);

/** 저장소의 마당 상태로 아이콘 셋을 그린다. 아이콘을 누르면 저장된 상태가 바뀌어 다시 그려진다 */
function Actions({ now }: { now: Date }) {
  const state = useAppStore((s) => currentProfile(s.profiles)?.yard ?? emptyYard());
  return <YardActions unreadLetters={state.unreadLetters} leaves={state.leaves} night={dayPart(now.getHours()) === "night"} asleep={lightsAreOff(state, toLocalDate(now), now.getHours())} day={9} onPet={usePetFumi()} />;
}

async function renderActions(now: Date, yard: Partial<YardState>) {
  const repo = createMemoryRepository({ profiles: [updateProfile(undefined, { yard: { ...emptyYard(), lastOpenedOn: "2026-12-09", ...yard } }, clockAt(now))] });
  const store = createAppStore(repo, clockAt(now));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <Actions now={now} />
    </AppStoreProvider>,
  );
  await screen.findByRole("group", { name: "후미와 놀기" });
  return store;
}

const yardOf = (store: Awaited<ReturnType<typeof renderActions>>) => currentProfile(store.getState().profiles)?.yard;

describe("후미네 마당 아이콘 셋", () => {
  it("AC-2 쓰다듬기는 늘 첫째이고, 누르면 오늘 쓰다듬은 일로 남는다", async () => {
    const store = await renderActions(new Date(2026, 11, 9, 13), {});
    const buttons = within(screen.getByRole("group", { name: "후미와 놀기" })).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["쓰다듬기", "불 끄기", "우체통"]);
    await userEvent.click(buttons[0]!);
    await waitFor(() => expect(yardOf(store)?.dayDone).toEqual(["pet"]));
  });

  it("AC-2 비운 흔적이 있는 낮에는 가운데가 낙엽 쓸기이고, 쓸면 낙엽이 사라진다", async () => {
    const store = await renderActions(new Date(2026, 11, 9, 13), { leaves: 3 });
    await userEvent.click(screen.getByRole("button", { name: "낙엽 쓸기" }));
    await waitFor(() => expect(yardOf(store)?.leaves).toBe(0));
    expect(screen.getByRole("button", { name: "불 끄기" })).toHaveProperty("disabled", true);
  });

  it("AC-2 밤에는 낙엽이 있어도 가운데가 불 끄기이고, 끄면 눌린 상태가 된다", async () => {
    await renderActions(new Date(2026, 11, 9, 22, 30), { leaves: 2 });
    const lights = screen.getByRole("button", { name: "불 끄기" });
    expect(lights.getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(lights);
    await waitFor(() => expect(lights.getAttribute("aria-pressed")).toBe("true"));
  });

  it("AC-2 안 읽은 편지가 있으면 우체통에 숫자 없는 점이 있고, 열면 편지를 보이고 점이 사라진다", async () => {
    const store = await renderActions(new Date(2026, 11, 9, 13), { unreadLetters: 2 });
    const mailbox = screen.getByRole("button", { name: "우체통 안 읽은 편지가 있어요" });
    expect(mailbox.textContent).not.toMatch(/\d/);
    await userEvent.click(mailbox);
    const sheet = await screen.findByRole("dialog", { name: "후미 편지" });
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(2);
    await waitFor(() => expect(yardOf(store)?.unreadLetters).toBe(0));
    expect(screen.getByRole("button", { name: "우체통" })).toBeTruthy();
  });
});

describe("후미 마음 줄", () => {
  it("AC-3 찬 칸, 흐려진 칸, 빈 칸을 차례로 그리고 읽기 프로그램에 칸 수를 알린다", () => {
    renderWithIntl(<HeartRow state={{ ...emptyYard(), cells: 1, faded: 1 }} caption="후미가 조금 서운했대요" />);
    const hearts = screen.getByRole("img", { name: "후미 마음 1단계. 다섯 칸 가운데 1칸이 찼고 1칸이 흐려졌어요" });
    expect([...hearts.querySelectorAll("svg")].map((s) => s.getAttribute("data-cell"))).toEqual(["filled", "faded", "empty", "empty", "empty"]);
    expect(screen.getByText("후미가 조금 서운했대요")).toBeTruthy();
  });
});
