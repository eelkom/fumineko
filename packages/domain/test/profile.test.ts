import { describe, expect, it } from "vitest";
import { entry } from "./fixtures";
import { CHARACTERS, chooseCharacter, completeWelcome, namePet, normalizePetName, petName, shouldAskName, shouldShowWelcome, notesEnabled, setNotesEnabled, currentCharacter, DEFAULT_CHARACTER, isCharacterId, mergeRecords, PROFILE_ID, profileSchema, softDelete } from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });

describe("AC-1 기본 캐릭터는 후미다", () => {
  it("AC-1 프로필이 없으면 후미이고, 넷 가운데 후미가 첫째다", () => {
    expect(DEFAULT_CHARACTER).toBe("fumi");
    expect(CHARACTERS[0]).toBe("fumi");
    expect(currentCharacter([])).toBe("fumi");
  });

  it("AC-1 지운 프로필은 쓰지 않는다", () => {
    const p = chooseCharacter(undefined, "hanko", at("2026-11-26T09:00:00.000Z"));
    expect(currentCharacter([softDelete(p, new Date("2026-11-26T10:00:00.000Z"))])).toBe("fumi");
  });
});

describe("AC-2 캐릭터 고르기는 프로필 레코드 하나만 바꾼다", () => {
  it("AC-2 처음 고르면 고정 id 프로필을 만들고 스키마를 통과한다", () => {
    const p = chooseCharacter(undefined, "maki", at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.parse(p)).toEqual(p);
    expect(p).toMatchObject({ id: PROFILE_ID, character: "maki", createdAt: p.updatedAt });
  });

  it("AC-2 다시 고르면 같은 레코드의 고친 시각만 늦어진다", () => {
    const first = chooseCharacter(undefined, "maki", at("2026-11-26T09:00:00.000Z"));
    const next = chooseCharacter(first, "shiori", at("2026-11-26T09:05:00.000Z"));
    expect(next).toMatchObject({ id: PROFILE_ID, createdAt: first.createdAt, updatedAt: "2026-11-26T09:05:00.000Z", character: "shiori" });
    expect(currentCharacter(mergeRecords([first], [next]))).toBe("shiori");
  });

  it("AC-2 모르는 캐릭터는 스키마가 거른다", () => {
    const p = chooseCharacter(undefined, "fumi", at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.safeParse({ ...p, character: "dachshund" }).success).toBe(false);
    expect(isCharacterId("hanko")).toBe(true);
    expect(isCharacterId("corgi")).toBe(false);
  });
});

describe("AC-6 쪽지 끄기", () => {
  it("AC-6 처음에는 쪽지를 받고, 끄면 꺼지고, 다시 켜면 표시가 사라진다", () => {
    expect(notesEnabled([])).toBe(true);
    const off = setNotesEnabled(undefined, false, at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.parse(off)).toEqual(off);
    expect(off).toMatchObject({ id: PROFILE_ID, character: "fumi", notesOff: true });
    expect(notesEnabled([off])).toBe(false);
    const on = setNotesEnabled(off, true, at("2026-11-26T09:01:00.000Z"));
    expect(on).not.toHaveProperty("notesOff");
    expect(notesEnabled([on])).toBe(true);
  });

  it("AC-6 쪽지를 꺼도 고른 캐릭터는 그대로다", () => {
    const maki = chooseCharacter(undefined, "maki", at("2026-11-26T09:00:00.000Z"));
    expect(setNotesEnabled(maki, false, at("2026-11-26T09:01:00.000Z")).character).toBe("maki");
  });
});

describe("환영 한 장과 이름", () => {
  it("AC-1 환영은 기록이 없고 넘긴 적이 없는 첫 방문에만 보인다", () => {
    expect(shouldShowWelcome([], [])).toBe(true);
    expect(shouldShowWelcome([], [entry("2026-11-20", 3)])).toBe(false);
    expect(shouldShowWelcome([], [entry("2026-11-20", 3, { isSample: true })])).toBe(true);
    const welcomed = completeWelcome(undefined, at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.parse(welcomed)).toEqual(welcomed);
    expect(shouldShowWelcome([welcomed], [])).toBe(false);
  });

  it("AC-2 이름은 앞뒤 공백을 지우고 10글자로 자르며, 비면 건너뛰기와 같다", () => {
    expect(normalizePetName("  콩이  ")).toBe("콩이");
    expect(normalizePetName("   ")).toBeNull();
    expect(normalizePetName("가나다라마바사아자차카")).toBe("가나다라마바사아자차");
    expect(normalizePetName("🐱🐱🐱🐱🐱🐱🐱🐱🐱🐱🐱")).toBe("🐱".repeat(10));
  });

  it("AC-2 건너뛰면 이름 칸이 끝나고 기본 이름이 남는다", () => {
    expect(shouldAskName([])).toBe(true);
    const skipped = namePet(undefined, "fumi", null, at("2026-11-26T09:00:00.000Z"));
    expect(shouldAskName([skipped])).toBe(false);
    expect(petName([skipped], "fumi")).toBeNull();
    expect(namePet(undefined, "fumi", "   ", at("2026-11-26T09:00:00.000Z")).names).toBeUndefined();
  });

  it("AC-3 정한 이름은 그 캐릭터에만 붙는다", () => {
    const named = namePet(undefined, "fumi", "콩이", at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.parse(named)).toEqual(named);
    expect(petName([named], "fumi")).toBe("콩이");
    expect(petName([named], "maki")).toBeNull();
  });
});
