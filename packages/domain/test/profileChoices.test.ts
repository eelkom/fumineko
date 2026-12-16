import { describe, expect, it } from "vitest";
import {
  chooseCharacter,
  emptyYard,
  markAppNoticeShown,
  markDangolNudgeShown,
  markFriendOfferShown,
  markHomeScreenHintShown,
  markLoginPromptShown,
  markMoveOutHintShown,
  markPaid,
  closeDangolNudge,
  closeLoginPrompt,
  openYard,
  profileChoices,
  restToday,
  setNotesEnabled,
  updateProfile,
  visitYard,
  wearInYard,
  yardAction,
  type Profile,
  type YardState,
} from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });
const T0 = at("2026-12-10T00:00:00.000Z");
const T1 = at("2026-12-20T09:00:00.000Z");
const yard: YardState = { ...emptyYard(), lastOpenedOn: "2026-12-10", cells: 7, level: 1, friendsMet: ["pote"] };
const base = (): Profile => updateProfile(undefined, { yard }, T0);
const same = (next: Profile) => profileChoices(next) === profileChoices(base());
const withYard = (patch: Partial<YardState>) => updateProfile(base(), { yard: { ...yard, ...patch } }, T1);

describe("프로필에서 사람이 정했거나 쌓은 값", () => {
  it("AC-7 열흘 비운 뒤 앱을 열기만 하면 낙엽과 편지가 쌓이고 칸이 흐려져도 그대로다", () => {
    const opened = openYard(yard, "2026-12-20");
    expect(opened).toMatchObject({ cells: 5, faded: 2, sulky: true });
    expect(same(updateProfile(base(), { yard: opened }, T1))).toBe(true);
  });

  it("AC-7 앱을 열 때 친구가 저절로 놀러 와도 그대로다", () => {
    const visited = visitYard(openYard(yard, "2026-12-20"), new Date(2026, 11, 20, 10), "2026-12-01");
    expect(visited.friendsMet).not.toEqual(yard.friendsMet);
    expect(same(updateProfile(base(), { yard: visited }, T1))).toBe(true);
  });

  it("비운 날 흐려졌다가 쓰다듬어 돌아온 칸은 다시 쓰다듬으면 돌아오므로 세지 않는다", () => {
    const back = yardAction(openYard(yard, "2026-12-20"), "pet", "2026-12-20");
    expect(back).toMatchObject({ cells: 6, faded: 1 });
    expect(same(updateProfile(base(), { yard: back }, T1))).toBe(true);
  });

  it("AC-7 안내가 보인 날과 닫은 표시, 쉬기를 누른 날은 세지 않는다", () => {
    const today = "2026-12-20";
    const notices = [markLoginPromptShown, closeLoginPrompt, markHomeScreenHintShown, markMoveOutHintShown, markDangolNudgeShown, markFriendOfferShown, markAppNoticeShown, restToday];
    for (const mark of notices) expect(same(mark(base(), today, T1)), mark.name).toBe(true);
    expect(same(closeDangolNudge(base(), T1))).toBe(true);
    expect(same(updateProfile(base(), { namePromptDone: true, welcomedAt: "2026-12-20T00:00:00.000Z" }, T1))).toBe(true);
  });

  it("AC-7 그날만 쓰는 마당 값은 세지 않는다", () => {
    const daily: Partial<YardState>[] = [
      { lastOpenedOn: "2026-12-20" },
      { dayOn: "2026-12-20" },
      { dayDone: ["pet"] },
      { lightsOffOn: "2026-12-20" },
      { sulky: true },
      { leaves: 3 },
      { unreadLetters: 2 },
      { log: [{ at: "2026-12-20T00:00:00.000Z", kind: "friendCame", friend: "pote" }] as never },
      { speechOn: "2026-12-20" },
      { giftSeen: "winter-2026" },
    ];
    for (const patch of daily) expect(same(withYard(patch)), Object.keys(patch)[0]).toBe(true);
  });

  it("AC-2 캐릭터, 이름, 쪽지 끄기를 바꾸면 달라진다", () => {
    expect(same(chooseCharacter(base(), "soba", T1))).toBe(false);
    expect(same(updateProfile(base(), { names: { fumi: "콩이" } }, T1))).toBe(false);
    expect(same(setNotesEnabled(base(), false, T1))).toBe(false);
    expect(same(setNotesEnabled(setNotesEnabled(base(), false, T1), true, T1))).toBe(true);
  });

  it("AC-2 옷, 단골 상자, 애칭, 결제한 적, 계절 선물이 바뀌면 달라진다", () => {
    expect(same(updateProfile(base(), { yard: wearInYard(yard, "head", "hat") }, T1))).toBe(false);
    expect(same(updateProfile(base(), { yard: markPaid(yard) }, T1))).toBe(false);
    for (const patch of [{ nickname: "보리" }, { tried: ["hat"] }, { gifts: ["winter-2026"] }] as Partial<YardState>[])
      expect(same(withYard(patch)), Object.keys(patch)[0]).toBe(false);
  });

  it("AC-2 후미 마음이 한 칸 더 차거나 단계가 오르면 달라진다", () => {
    const petted = ["pet", "envelope"].reduce<YardState>((s, a) => yardAction(s, a as "pet", "2026-12-20"), yard);
    expect(petted.cells).toBe(8);
    expect(same(updateProfile(base(), { yard: petted }, T1))).toBe(false);
    expect(same(withYard({ level: 2 }))).toBe(false);
  });

  it("프로필이 없거나 앱이 막 만든 기본 프로필은 같고, 빈 마당도 같다", () => {
    const made = updateProfile(undefined, {}, T0);
    expect(profileChoices(made)).toBe(profileChoices(undefined));
    expect(profileChoices(updateProfile(undefined, { yard: openYard(undefined, "2026-12-20") }, T1))).toBe(profileChoices(undefined));
    expect(profileChoices(base())).not.toBe(profileChoices(undefined));
  });

  it("칸 순서와 목록 순서가 달라도 같다", () => {
    const a = withYard({ wear: { head: "hat", neck: "scarf" }, tried: ["hat", "scarf"] });
    const b = withYard({ tried: ["scarf", "hat"], wear: { neck: "scarf", head: "hat" } });
    expect(profileChoices(a)).toBe(profileChoices(b));
  });
});
