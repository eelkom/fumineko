import { describe, expect, it } from "vitest";
import { closeLoginPrompt, keepSafeNotice, LOGIN_PROMPT_INTERVAL_DAYS, LOGIN_PROMPT_MAX, markHomeScreenHintShown, markLoginPromptShown, profileSchema, softDelete, type Profile } from "../src";
import { entry, fixedDeps } from "./fixtures";

const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
const guest = { canLogin: true, signedIn: false, canHomeScreen: true, inApp: false };
const notice = (entries: ReturnType<typeof entry>[], today: string, profiles: Profile[] = [], extra: Partial<typeof guest> = {}) =>
  keepSafeNotice({ entries, profiles, today, ...guest, ...extra });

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

  it("AC-1 같은 날 다시 보여도 한 번으로 세고, 닫은 날에는 그날 다시 보이지 않는다", () => {
    const once = markLoginPromptShown(markLoginPromptShown(undefined, "2026-11-01", deps), "2026-11-01", deps);
    expect(once.loginPromptCount).toBe(1);
    expect(notice([entry("2026-11-01")], "2026-11-01", [once])).toBe("login");
    const closed = closeLoginPrompt(once, "2026-11-01", deps);
    expect(notice([entry("2026-11-01")], "2026-11-01", [closed])).toBeNull();
    expect(profileSchema.parse(closed)).toMatchObject({ loginPromptOn: "2026-11-01", loginPromptCount: 1, loginPromptClosedOn: "2026-11-01" });
  });

  it("로그인했으면 어느 안내도 오지 않고, 로그인을 쓸 수 없으면 처음 기록한 날 홈 화면 안내가 온다", () => {
    expect(notice([entry("2026-11-01")], "2026-11-01", [], { signedIn: true })).toBeNull();
    expect(notice([entry("2026-11-01")], "2026-11-01", [], { canLogin: false })).toBe("homeScreen");
    const hinted = [markHomeScreenHintShown(undefined, "2026-11-01", deps)];
    expect(notice([entry("2026-11-01"), entry("2026-11-02")], "2026-11-02", hinted, { canLogin: false })).toBeNull();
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
});

describe("앱 안 브라우저에서 바깥 브라우저로 옮기기 안내", () => {
  const inApp = { inApp: true };
  it("AC-2 앱 안 브라우저에서 처음 기록한 날에는 다른 안내보다 먼저 옮기기 안내가 온다", () => {
    expect(notice([entry("2026-11-01")], "2026-11-01", [], inApp)).toBe("moveOut");
    expect(notice([entry("2026-11-01")], "2026-11-01", [], { ...inApp, canLogin: false })).toBe("moveOut");
  });

  it("AC-2 두 번째 기록한 날부터는 옮기기 안내가 아니라 원래 안내가 온다", () => {
    expect(notice([entry("2026-11-01"), entry("2026-11-02")], "2026-11-02", [], inApp)).toBe("login");
  });

  it("AC-2 보통 브라우저, 로그인한 사람, 기록하지 않은 날에는 오지 않는다", () => {
    expect(notice([entry("2026-11-01")], "2026-11-01")).toBe("login");
    expect(notice([entry("2026-11-01")], "2026-11-01", [], { ...inApp, signedIn: true })).toBeNull();
    expect(notice([], "2026-11-01", [], inApp)).toBeNull();
  });
});
