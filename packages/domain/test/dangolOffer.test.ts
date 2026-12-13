import { describe, expect, it } from "vitest";
import { friendOfferDue, markFriendOfferShown, trialReminderAt, updateProfile } from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });

describe("AC-7 첫 친구 방문 다음 날의 권유", () => {
  it("AC-7 처음 친구가 온 날(만난 지 7일째)의 다음 날에만 권할 차례다. 문구가 \"어제 소바가 처음 놀러 왔었죠\"라 그날을 넘기면 오지 않는다", () => {
    expect([0, 6, 7, 8, 9, 30].map((day) => friendOfferDue(undefined, day))).toEqual([false, false, false, true, false, false]);
  });

  it("AC-7 한 번 보였으면 같은 날 다시 열어도, 그 뒤로도 다시 권하지 않는다", () => {
    const shown = markFriendOfferShown(undefined, "2026-12-08", at("2026-12-08T00:00:00.000Z"));
    expect(shown.friendOfferOn).toBe("2026-12-08");
    expect(friendOfferDue(shown, 8)).toBe(false);
    expect(markFriendOfferShown(shown, "2026-12-09", at("2026-12-09T00:00:00.000Z"))).toBe(shown);
  });

  it("AC-7 다른 설정을 가진 프로필에도 표시만 더한다", () => {
    const base = updateProfile(undefined, { notesOff: true }, at("2026-12-01T00:00:00.000Z"));
    const shown = markFriendOfferShown(base, "2026-12-08", at("2026-12-08T00:00:00.000Z"));
    expect([shown.notesOff, shown.friendOfferOn]).toEqual([true, "2026-12-08"]);
  });
});

describe("AC-6 체험이 끝나기 이틀 전 알림", () => {
  it("AC-6 체험이 끝나는 시각의 48시간 전에 알린다", () => {
    expect(trialReminderAt(new Date("2026-12-20T09:30:00.000Z"), new Date("2026-12-13T09:30:00.000Z"))?.toISOString()).toBe("2026-12-18T09:30:00.000Z");
  });

  it("AC-6 그 시각이 이미 지났거나 지금이면 알리지 않는다", () => {
    const expires = new Date("2026-12-20T09:30:00.000Z");
    expect(trialReminderAt(expires, new Date("2026-12-18T09:30:00.000Z"))).toBeNull();
    expect(trialReminderAt(expires, new Date("2026-12-19T00:00:00.000Z"))).toBeNull();
    expect(trialReminderAt(expires, new Date("2026-12-18T09:29:59.000Z"))?.toISOString()).toBe("2026-12-18T09:30:00.000Z");
  });
});
