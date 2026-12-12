import { describe, expect, it } from "vitest";
import { entry } from "./fixtures";
import { CHARACTERS, chooseCharacter, notesEnabled, updateProfile, setNotesEnabled, currentCharacter, DEFAULT_CHARACTER, isCharacterId, LEGACY_CHARACTER_IDS, mergeRecords, migrateLegacyCharacters, PROFILE_ID, profileSchema, softDelete } from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });

describe("AC-1 기본 캐릭터는 후미다", () => {
  it("AC-1 프로필이 없으면 후미이고, 넷 가운데 후미가 첫째다", () => {
    expect(DEFAULT_CHARACTER).toBe("fumi");
    expect(CHARACTERS[0]).toBe("fumi");
    expect(currentCharacter([])).toBe("fumi");
  });

  it("AC-1 지운 프로필은 쓰지 않는다", () => {
    const p = chooseCharacter(undefined, "pote", at("2026-11-26T09:00:00.000Z"));
    expect(currentCharacter([softDelete(p, new Date("2026-11-26T10:00:00.000Z"))])).toBe("fumi");
  });
});

describe("AC-2 캐릭터 고르기는 프로필 레코드 하나만 바꾼다", () => {
  it("AC-2 처음 고르면 고정 id 프로필을 만들고 스키마를 통과한다", () => {
    const p = chooseCharacter(undefined, "soba", at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.parse(p)).toEqual(p);
    expect(p).toMatchObject({ id: PROFILE_ID, character: "soba", createdAt: p.updatedAt });
  });

  it("AC-2 다시 고르면 같은 레코드의 고친 시각만 늦어진다", () => {
    const first = chooseCharacter(undefined, "soba", at("2026-11-26T09:00:00.000Z"));
    const next = chooseCharacter(first, "yuzu", at("2026-11-26T09:05:00.000Z"));
    expect(next).toMatchObject({ id: PROFILE_ID, createdAt: first.createdAt, updatedAt: "2026-11-26T09:05:00.000Z", character: "yuzu" });
    expect(currentCharacter(mergeRecords([first], [next]))).toBe("yuzu");
  });

  it("AC-2 모르는 캐릭터는 스키마가 거른다", () => {
    const p = chooseCharacter(undefined, "fumi", at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.safeParse({ ...p, character: "dachshund" }).success).toBe(false);
    expect(isCharacterId("pote")).toBe(true);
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
    const soba = chooseCharacter(undefined, "soba", at("2026-11-26T09:00:00.000Z"));
    expect(setNotesEnabled(soba, false, at("2026-11-26T09:01:00.000Z")).character).toBe("soba");
  });
});

describe("예전 환영 표시와 이름", () => {
  it("환영 장이 있던 때 넘긴 시각(welcomedAt)이 남은 프로필도 그대로 읽는다", () => {
    const old = { ...chooseCharacter(undefined, "fumi", at("2026-11-26T09:00:00.000Z")), welcomedAt: "2026-11-26T09:00:00.000Z" };
    expect(profileSchema.parse(old)).toEqual(old);
  });

  it("예전에 지어 준 이름이 남은 프로필도 그대로 읽힌다", () => {
    const old = updateProfile(undefined, { names: { fumi: "콩이", pote: "콩떡" }, namePromptDone: true }, at("2026-11-26T09:00:00.000Z"));
    expect(profileSchema.parse(old)).toEqual(old);
  });
});

describe("AC-5 옛 친구 id로 저장된 프로필을 새 id로 옮긴다", () => {
  const meta = { id: PROFILE_ID, createdAt: "2026-11-25T09:00:00.000Z", updatedAt: "2026-11-25T10:00:00.000Z" };

  it("AC-5 옛 id는 셋이고 모두 새 친구 id로 간다", () => {
    expect(LEGACY_CHARACTER_IDS).toEqual({ maki: "soba", hanko: "pote", shiori: "yuzu" });
    expect(Object.values(LEGACY_CHARACTER_IDS).every(isCharacterId)).toBe(true);
  });

  it.each([
    ["maki", "soba"],
    ["hanko", "pote"],
    ["shiori", "yuzu"],
  ] as const)("AC-5 %s는 %s가 되고 이름 값과 고친 시각은 그대로다", (legacy, next) => {
    const old = { ...meta, character: legacy, names: { [legacy]: "콩이", fumi: "후" }, notesOff: true };
    const moved = migrateLegacyCharacters(old);
    expect(moved).toEqual({ ...meta, character: next, names: { [next]: "콩이", fumi: "후" }, notesOff: true });
    expect(profileSchema.parse(moved)).toEqual(moved);
    expect(profileSchema.safeParse(old).success).toBe(false);
  });

  it("AC-5 이름 키만 옛 id여도 옮긴다", () => {
    expect(migrateLegacyCharacters({ ...meta, character: "fumi", names: { shiori: "유" } })).toEqual({ ...meta, character: "fumi", names: { yuzu: "유" } });
  });

  it("AC-5 옛 키와 새 키가 함께 있으면 새 키의 이름을 남긴다", () => {
    expect(migrateLegacyCharacters({ ...meta, character: "soba", names: { maki: "옛", soba: "새" } }).names).toEqual({ soba: "새" });
    // 새 키가 먼저 적혀 있어도 옛 키가 덮지 않는다
    expect(migrateLegacyCharacters({ ...meta, character: "soba", names: { soba: "새", maki: "옛" } }).names).toEqual({ soba: "새" });
  });

  it("AC-5 옛 캐릭터 id만 있고 지어 준 이름이 없는 프로필도 옮긴다", () => {
    expect(migrateLegacyCharacters({ ...meta, character: "maki" })).toEqual({ ...meta, character: "soba" });
  });

  it("AC-5 바꿀 것이 없으면 받은 레코드를 그대로 돌려준다", () => {
    const current = chooseCharacter(undefined, "pote", at("2026-11-26T09:00:00.000Z"));
    expect(migrateLegacyCharacters(current)).toBe(current);
    expect(migrateLegacyCharacters(null)).toBeNull();
    expect(migrateLegacyCharacters({ id: "x" })).toEqual({ id: "x" });
  });
});

describe("예전 프로필 읽기", () => {
  it("AC-3 예전에 저장한 앱 알림 신청 날짜가 있어도 읽히고, 그 값은 남기지 않는다", () => {
    const p = chooseCharacter(undefined, "soba", at("2026-11-26T09:00:00.000Z"));
    const parsed = profileSchema.parse({ ...p, appNoticeOn: "2026-11-28" });
    expect(parsed).toEqual(p);
    expect("appNoticeOn" in parsed).toBe(false);
  });
});
