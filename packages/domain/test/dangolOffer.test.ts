import { describe, expect, it } from "vitest";
import { FIRST_FRIEND, friendOfferDue, markFriendOfferShown, updateProfile } from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });

describe("AC-7 첫 친구 방문 다음 날의 권유", () => {
  it("AC-7 처음 친구가 온 날(만난 지 7일째)의 다음 날에만 권할 차례다. 문구가 \"어제 소바가 처음 놀러 왔었죠\"라 그날을 넘기면 오지 않는다", () => {
    expect([0, 6, 7, 8, 9, 30].map((day) => friendOfferDue(undefined, day))).toEqual([false, false, false, true, false, false]);
  });

  it("AC-7 권유 문구가 부르는 친구는 처음 마당에 오는 소바다", () => {
    expect(FIRST_FRIEND).toBe("soba");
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
