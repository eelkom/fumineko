import { describe, expect, it } from "vitest";
import { closeLoginPrompt, keepSafeNotice, keepSafeQuiet, loginPromptAttempt, LOGIN_PROMPT_INTERVAL_DAYS, LOGIN_PROMPT_MAX, loginPromptSkipped, markHomeScreenHintShown, markLoginPromptShown, markMoveOutHintShown, profileSchema, returningLoginOffered, softDelete, type Profile } from "../src";
import { entry, fixedDeps } from "./fixtures";

const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
const guest = { canLogin: true, signedIn: false, canHomeScreen: true, inApp: false, inAppLogin: false };
const notice = (entries: ReturnType<typeof entry>[], today: string, profiles: Profile[] = [], extra: Partial<typeof guest> = {}) =>
  keepSafeNotice({ entries, profiles, today, ...guest, ...extra });
const skipped = (entries: ReturnType<typeof entry>[], today: string, profiles: Profile[] = [], extra: Partial<typeof guest> = {}) =>
  loginPromptSkipped({ entries, profiles, today, ...guest, ...extra });

describe("기록 지키기 안내 한 줄", () => {
  it("AC-1 처음 기록한 날에는 로그인 권유가 오고, 다음 기록한 날에는 홈 화면 안내가 온다", () => {
    const first = [entry("2026-11-01")];
    expect(notice(first, "2026-11-01")).toBe("login");
    const shown = markLoginPromptShown(undefined, "2026-11-01", deps);
    expect(notice([...first, entry("2026-11-03")], "2026-11-03", [shown])).toBe("homeScreen");
    const hinted = markHomeScreenHintShown(shown, "2026-11-03", deps);
    expect(notice([...first, entry("2026-11-03")], "2026-11-03", [hinted])).toBe("homeScreen");
    expect(notice([...first, entry("2026-11-03"), entry("2026-11-04")], "2026-11-04", [hinted])).toBeNull();
  });

  it("AC-1 권유는 보인 날로부터 정한 간격이 지난 뒤 기록한 날에 다시 오고, 정한 횟수를 넘지 않는다", () => {
    let profile = markHomeScreenHintShown(markLoginPromptShown(undefined, "2026-11-01", deps), "2026-11-02", deps);
    const days = ["2026-11-01", "2026-11-02", "2026-11-05", "2026-11-08", "2026-11-09"].map((d) => entry(d));
    expect(notice(days, "2026-11-05", [profile])).toBeNull();
    expect(notice(days, "2026-11-08", [profile])).toBe("login");
    expect(LOGIN_PROMPT_INTERVAL_DAYS).toBe(7);
    // 스펙: 보이는 날은 최대 3번
    expect(LOGIN_PROMPT_MAX).toBe(3);
    profile = markLoginPromptShown(markLoginPromptShown(profile, "2026-12-01", deps), "2026-12-08", deps);
    expect(profile.loginPromptCount).toBe(3);
    expect(notice([...days, entry("2027-01-01")], "2027-01-01", [profile])).toBeNull();
  });

  it("AC-8 권유 회차는 오늘 보이기 전이면 다음 회차, 보인 뒤면 그 회차다", () => {
    expect(loginPromptAttempt(undefined, "2026-11-01")).toBe(1);
    const first = markLoginPromptShown(undefined, "2026-11-01", deps);
    expect(loginPromptAttempt(first, "2026-11-01")).toBe(1);
    expect(loginPromptAttempt(first, "2026-11-08")).toBe(2);
    const third = markLoginPromptShown(markLoginPromptShown(first, "2026-11-08", deps), "2026-11-15", deps);
    expect(loginPromptAttempt(third, "2026-11-15")).toBe(3);
  });

  it("AC-1 같은 날 다시 보여도 한 번으로 세고, 닫은 날에는 그날 다시 보이지 않는다", () => {
    const once = markLoginPromptShown(markLoginPromptShown(undefined, "2026-11-01", deps), "2026-11-01", deps);
    expect(once.loginPromptCount).toBe(1);
    expect(notice([entry("2026-11-01")], "2026-11-01", [once])).toBe("login");
    const closed = closeLoginPrompt(once, "2026-11-01", deps);
    expect(notice([entry("2026-11-01")], "2026-11-01", [closed])).toBeNull();
    expect(profileSchema.parse(closed)).toMatchObject({ loginPromptOn: "2026-11-01", loginPromptCount: 1, loginPromptClosedOn: "2026-11-01" });
  });

  it("AC-6 로그인했거나 로그인을 쓸 수 없어도 홈 화면 안내는 둘째로 기록한 날 한 번 온다", () => {
    const two = [entry("2026-11-01"), entry("2026-11-02")];
    for (const extra of [{ signedIn: true }, { canLogin: false }]) {
      expect(notice([entry("2026-11-01")], "2026-11-01", [], extra)).toBeNull();
      expect(notice(two, "2026-11-02", [], extra)).toBe("homeScreen");
      const hinted = [markHomeScreenHintShown(undefined, "2026-11-02", deps)];
      expect(notice(two, "2026-11-02", hinted, extra)).toBe("homeScreen");
      expect(notice([...two, entry("2026-11-03")], "2026-11-03", hinted, extra)).toBeNull();
    }
  });

  it("홈 화면에서 연 앱이나 데스크톱에는 홈 화면 안내가 오지 않고, 오늘 기록하지 않았으면 아무것도 오지 않는다", () => {
    const shown = [markLoginPromptShown(undefined, "2026-11-01", deps)];
    expect(notice([entry("2026-11-01"), entry("2026-11-02")], "2026-11-02", shown, { canHomeScreen: false })).toBeNull();
    expect(notice([entry("2026-11-01")], "2026-11-02")).toBeNull();
  });

  it("홈 화면 안내는 첫날 권유가 보이지 않았거나 다음 기록이 늦어 권유가 다시 와도, 권유가 없는 첫 기록한 날에 온다", () => {
    // 첫날 쪽지를 펴지 않아 권유가 보이지 않았다. 둘째 날은 권유가 오고, 셋째 날 홈 화면 안내가 온다
    const days = ["2026-11-01", "2026-11-02", "2026-11-03"].map((d) => entry(d));
    expect(notice(days, "2026-11-02")).toBe("login");
    const shownOnSecond = [markLoginPromptShown(undefined, "2026-11-02", deps)];
    expect(notice(days, "2026-11-03", shownOnSecond)).toBe("homeScreen");
    // 둘째 기록이 8일 뒤라 권유가 다시 와도, 그다음 기록한 날 홈 화면 안내가 온다
    const late = ["2026-11-01", "2026-11-09", "2026-11-10"].map((d) => entry(d));
    const again = [markLoginPromptShown(markLoginPromptShown(undefined, "2026-11-01", deps), "2026-11-09", deps)];
    expect(notice(late, "2026-11-09", again)).toBe("login");
    expect(notice(late, "2026-11-10", again)).toBe("homeScreen");
  });

  it("예시 기록과 지운 기록은 기록한 날로 세지 않는다", () => {
    const sample = entry("2026-10-30", 3, { isSample: true });
    const gone = softDelete(entry("2026-10-31"), new Date("2026-10-31T10:00:00.000Z"));
    expect(notice([sample, gone, entry("2026-11-01")], "2026-11-01")).toBe("login");
  });

  it("AC-6 둘째로 기록한 날을 셀 때 예시, 지운 기록, 오늘보다 뒤 날짜 기록은 빼서 홈 화면 안내가 이르게 오지 않는다", () => {
    const member = { signedIn: true };
    const today = "2026-11-02";
    expect(notice([entry("2026-11-01", 3, { isSample: true }), entry(today)], today, [], member)).toBeNull();
    expect(notice([softDelete(entry("2026-11-01"), new Date("2026-11-01T10:00:00.000Z")), entry(today)], today, [], member)).toBeNull();
    expect(notice([entry(today), entry("2026-11-03")], today, [], member)).toBeNull();
    expect(notice([entry("2026-11-01"), entry(today)], today, [], member)).toBe("homeScreen");
  });

  it("오늘 기록이 예시나 지운 것뿐이면 오늘은 기록한 날이 아니라 안내가 오지 않는다", () => {
    const today = "2026-11-01";
    expect(notice([entry(today, 3, { isSample: true })], today)).toBeNull();
    expect(notice([softDelete(entry(today), new Date("2026-11-01T10:00:00.000Z"))], today)).toBeNull();
  });
});

describe("힘든 날", () => {
  it("AC-2 힘들어와 별로야 날에는 첫날이라도 안내가 오지 않고, 다음 봉투 날 첫 권유가 온다", () => {
    for (const mood of [1, 2] as const) {
      const hard = [entry("2026-11-01", mood)];
      expect(notice(hard, "2026-11-01")).toBeNull();
      expect(skipped(hard, "2026-11-01")).toBe("hard_mood");
      expect(notice([...hard, entry("2026-11-02")], "2026-11-02")).toBe("login");
    }
    expect(skipped([entry("2026-11-01")], "2026-11-01")).toBeNull();
  });

  it("AC-2 간격이 지나 권유가 올 날이 힘든 날이면 그날을 건너뛰고 다음 봉투 날 온다", () => {
    const shown = [markLoginPromptShown(undefined, "2026-11-01", deps)];
    const days = [entry("2026-11-01"), entry("2026-11-02"), entry("2026-11-08", 1), entry("2026-11-09")];
    expect(notice(days, "2026-11-08", shown)).toBeNull();
    expect(skipped(days, "2026-11-08", shown)).toBe("hard_mood");
    expect(notice(days, "2026-11-09", shown)).toBe("login");
  });

  it("AC-2 권유가 올 날이 아니면 힘든 날이어도 건너뛴 권유로 세지 않는다", () => {
    const shown = [markLoginPromptShown(undefined, "2026-11-01", deps)];
    expect(skipped([entry("2026-11-01"), entry("2026-11-02", 1)], "2026-11-02", shown)).toBeNull();
    expect(skipped([entry("2026-11-01", 1)], "2026-11-01", [], { signedIn: true })).toBeNull();
  });

  it("AC-7 그날 권유가 이미 보인 뒤 기분을 힘들어나 별로야로 고쳐도 권유는 그날 남고, 건너뛴 권유로 세지 않는다", () => {
    const shown = markLoginPromptShown(undefined, "2026-11-01", deps);
    for (const mood of [1, 2] as const) {
      expect(notice([entry("2026-11-01", mood)], "2026-11-01", [shown])).toBe("login");
      expect(skipped([entry("2026-11-01", mood)], "2026-11-01", [shown])).toBeNull();
    }
    // 닫은 날, 다음 날, 로그인한 뒤에는 남지 않는다
    expect(notice([entry("2026-11-01", 1)], "2026-11-01", [closeLoginPrompt(shown, "2026-11-01", deps)])).toBeNull();
    expect(notice([entry("2026-11-01"), entry("2026-11-02", 1)], "2026-11-02", [shown])).toBeNull();
    expect(notice([entry("2026-11-01", 1)], "2026-11-01", [shown], { signedIn: true })).toBeNull();
  });

  it("AC-7 그날 보인 안내가 권유가 아니면 기분을 힘들어로 고칠 때 쉰다", () => {
    const hinted = markHomeScreenHintShown(markLoginPromptShown(undefined, "2026-11-01", deps), "2026-11-02", deps);
    expect(notice([entry("2026-11-01"), entry("2026-11-02", 1)], "2026-11-02", [hinted])).toBeNull();
  });

  it("쉬는 날 판정은 기록 지키기 안내 밖에서도 같은 날을 돌려준다", () => {
    expect(keepSafeQuiet([entry("2026-11-03", 2)], "2026-11-03")).toBe("hard_mood");
    expect(keepSafeQuiet([entry("2026-11-03")], "2026-11-03")).toBeNull();
    expect(keepSafeQuiet([entry("2026-11-02", 1)], "2026-11-03")).toBeNull();
  });

  it("AC-7 힘든 날 남는 것은 그날 이미 보인 권유뿐이고, 같은 날 보인 홈 화면 안내는 쉰다", () => {
    const both = markHomeScreenHintShown(markLoginPromptShown(undefined, "2026-11-02", deps), "2026-11-02", deps);
    const days = [entry("2026-11-01"), entry("2026-11-02", 1)];
    expect(notice(days, "2026-11-02", [both], { signedIn: true })).toBeNull();
  });
});

describe("앱 안 브라우저에서 바깥 브라우저로 옮기기 안내", () => {
  const android = { inApp: true, inAppLogin: false };
  const iphone = { inApp: true, inAppLogin: true };
  const d = (...dates: string[]) => dates.map((x) => entry(x));

  it("AC-4 Android 앱 안 브라우저는 첫 봉투 날 옮기기 안내가 먼저 오고, 다음 봉투 날 로그인 권유, 그다음 홈 화면 안내다", () => {
    expect(notice(d("2026-11-01"), "2026-11-01", [], android)).toBe("moveOut");
    const moved = markMoveOutHintShown(undefined, "2026-11-01", deps);
    expect(notice(d("2026-11-01"), "2026-11-01", [moved], android)).toBe("moveOut");
    expect(notice(d("2026-11-01", "2026-11-02"), "2026-11-02", [moved], android)).toBe("login");
    const prompted = markLoginPromptShown(moved, "2026-11-02", deps);
    expect(prompted.loginPromptCount).toBe(1);
    expect(notice(d("2026-11-01", "2026-11-02", "2026-11-03"), "2026-11-03", [prompted], android)).toBe("homeScreen");
    expect(notice(d("2026-11-01"), "2026-11-01", [], { ...android, canLogin: false })).toBe("moveOut");
  });

  it("AC-4 iPhone 앱 안 브라우저는 첫 봉투 날 로그인 권유가 옮기기 안내를 대신하고, 옮기기 안내는 다음 봉투 날 온다", () => {
    expect(notice(d("2026-11-01"), "2026-11-01", [], iphone)).toBe("login");
    const closed = closeLoginPrompt(markLoginPromptShown(undefined, "2026-11-01", deps), "2026-11-01", deps);
    expect(notice(d("2026-11-01"), "2026-11-01", [closed], iphone)).toBeNull();
    expect(notice(d("2026-11-01", "2026-11-02"), "2026-11-02", [closed], iphone)).toBe("moveOut");
    const moved = markMoveOutHintShown(closed, "2026-11-02", deps);
    expect(notice(d("2026-11-01", "2026-11-02", "2026-11-03"), "2026-11-03", [moved], iphone)).toBe("homeScreen");
  });

  it("AC-4 힘든 날에는 옮기기 안내도 미뤄지고, 로그인한 사람이나 기록하지 않은 날에는 오지 않는다", () => {
    expect(notice([entry("2026-11-01", 1)], "2026-11-01", [], android)).toBeNull();
    expect(notice([entry("2026-11-01", 1), entry("2026-11-02")], "2026-11-02", [], android)).toBe("moveOut");
    expect(notice(d("2026-11-01"), "2026-11-01", [], { ...android, signedIn: true })).toBeNull();
    expect(notice(d("2026-11-01", "2026-11-02"), "2026-11-02", [], { ...iphone, signedIn: true })).toBe("homeScreen");
    expect(notice([], "2026-11-01", [], android)).toBeNull();
  });

  it("옮기기 안내가 보인 날은 프로필에 남고 다시 남겨도 처음 날이 그대로다", () => {
    const moved = markMoveOutHintShown(markMoveOutHintShown(undefined, "2026-11-01", deps), "2026-11-02", deps);
    expect(profileSchema.parse(moved)).toMatchObject({ moveOutHintOn: "2026-11-01" });
  });

  it("홈 화면 안내가 보인 날은 프로필에 남고 다시 남겨도 처음 날이 그대로다", () => {
    const hinted = markHomeScreenHintShown(markHomeScreenHintShown(undefined, "2026-11-01", deps), "2026-11-02", deps);
    expect(profileSchema.parse(hinted)).toMatchObject({ homeScreenHintOn: "2026-11-01" });
  });
});

describe("전에 쓰던 기록 불러오기", () => {
  const known = { canLogin: true, signedIn: false, authKnown: true };
  const offered = (entries: ReturnType<typeof entry>[], extra: Partial<typeof known> = {}) => returningLoginOffered({ entries, ...known, ...extra });

  it("AC-1 로그인하지 않았고 보낸 봉투가 없으면 보인다. 예시와 지운 기록은 세지 않는다", () => {
    expect(offered([])).toBe(true);
    expect(offered([entry("2026-11-01", 3, { isSample: true })])).toBe(true);
    expect(offered([softDelete(entry("2026-11-01"), new Date(2026, 10, 2))])).toBe(true);
  });

  it("AC-3 봉투를 하나라도 보냈으면 보이지 않는다", () => {
    expect(offered([entry("2026-11-01")])).toBe(false);
    expect(offered([entry("2026-11-01", 3, { isSample: true }), entry("2026-11-02")])).toBe(false);
  });

  it("AC-3 로그인했거나, 로그인했는지 아직 모르거나, 로그인을 쓸 수 없으면 보이지 않는다", () => {
    expect(offered([], { signedIn: true })).toBe(false);
    expect(offered([], { authKnown: false })).toBe(false);
    expect(offered([], { canLogin: false })).toBe(false);
  });
});
