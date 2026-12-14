import { describe, expect, it } from "vitest";
import { appNoticeDue, closeDangolNudge, dangolNudgeVisible, markAppNoticeShown, markDangolNudgeShown, updateProfile } from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });

describe("첫 답장 뒤 단골 카드", () => {
  it("AC-8 처음 답장 시트를 닫은 날 카드가 오고 그날만 보인다", () => {
    const p = markDangolNudgeShown(undefined, "2026-12-13", at("2026-12-13T12:00:00.000Z"));
    expect(p.dangolNudgeOn).toBe("2026-12-13");
    expect(dangolNudgeVisible(p, "2026-12-13")).toBe(true);
    expect(dangolNudgeVisible(p, "2026-12-14")).toBe(false);
  });

  it("AC-8 다음 답장을 닫아도 다시 오지 않는다", () => {
    const first = markDangolNudgeShown(undefined, "2026-12-13", at("2026-12-13T12:00:00.000Z"));
    const again = markDangolNudgeShown(first, "2026-12-14", at("2026-12-14T12:00:00.000Z"));
    expect(again).toBe(first);
    expect(dangolNudgeVisible(again, "2026-12-14")).toBe(false);
  });

  it("AC-8 닫으면 같은 날에도 다시 보이지 않고, 두 번 닫아도 프로필을 다시 쓰지 않는다", () => {
    const shown = markDangolNudgeShown(updateProfile(undefined, { notesOff: false }, at("2026-12-12T12:00:00.000Z")), "2026-12-13", at("2026-12-13T12:00:00.000Z"));
    const closed = closeDangolNudge(shown, at("2026-12-13T12:01:00.000Z"));
    expect(closed.dangolNudgeClosed).toBe(true);
    expect(dangolNudgeVisible(closed, "2026-12-13")).toBe(false);
    expect(closeDangolNudge(closed, at("2026-12-13T12:02:00.000Z"))).toBe(closed);
  });

  it("프로필이 없을 때 닫아도 닫은 것으로 남는다", () => {
    expect(closeDangolNudge(undefined, at("2026-12-13T12:00:00.000Z")).dangolNudgeClosed).toBe(true);
  });

  it("카드가 온 적 없으면 보이지 않는다", () => {
    expect(dangolNudgeVisible(undefined, "2026-12-13")).toBe(false);
    expect(dangolNudgeVisible(updateProfile(undefined, { notesOff: true }, at("2026-12-13T12:00:00.000Z")), "2026-12-13")).toBe(false);
  });
});

describe("로그인 직후 앱 안내", () => {
  it("AC-9 처음 보인 날을 남기고, 다시 로그인해도 다시 오지 않는다", () => {
    expect(appNoticeDue(undefined)).toBe(true);
    const shown = markAppNoticeShown(undefined, "2026-12-13", at("2026-12-13T12:00:00.000Z"));
    expect(shown.appInviteOn).toBe("2026-12-13");
    expect(appNoticeDue(shown)).toBe(false);
    expect(markAppNoticeShown(shown, "2026-12-14", at("2026-12-14T12:00:00.000Z"))).toBe(shown);
  });
});
