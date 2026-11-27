import { CHARACTERS, DEFAULT_CHARACTER, PET_NAME_MAX, type CharacterId } from "./constants";
import type { LocalDate } from "./localDate";
import type { DomainDeps } from "./deps";
import { isActive, newMeta, touch } from "./records";
import type { Entry, Profile } from "./schema";

/**
 * 프로필은 기기마다 하나다. id를 고정해 두 탭이 함께 처음 써도, 게스트 기록을 계정에 합쳐도
 * 같은 레코드를 덮어쓸 뿐 둘로 갈라지지 않는다. 같은 id끼리는 고친 시각이 늦은 쪽이 남는다.
 */
export const PROFILE_ID = "00000000-0000-4000-8000-00000000b001";

/** 저장된 프로필 가운데 쓰는 것. 없으면 undefined */
export const currentProfile = (profiles: readonly Profile[]): Profile | undefined =>
  profiles.find((p) => p.id === PROFILE_ID && p.deletedAt === undefined);

/** 함께 지내는 캐릭터. 고른 적이 없으면 후미 */
export const currentCharacter = (profiles: readonly Profile[]): CharacterId => currentProfile(profiles)?.character ?? DEFAULT_CHARACTER;

export const isCharacterId = (value: unknown): value is CharacterId => (CHARACTERS as readonly unknown[]).includes(value);

/** 친구 캐릭터의 옛 id와 새 id. 옛 id로 저장된 프로필을 새 id로 옮길 때만 쓴다 */
export const LEGACY_CHARACTER_IDS: Readonly<Record<string, CharacterId>> = { maki: "soba", hanko: "pote", shiori: "yuzu" };

const isLegacyId = (id: unknown): id is string => typeof id === "string" && Object.hasOwn(LEGACY_CHARACTER_IDS, id);
const renameId = (id: string): string => (isLegacyId(id) ? (LEGACY_CHARACTER_IDS[id] as string) : id);

/** 지어 준 이름의 옛 키를 새 키로. 옛 키와 새 키가 함께 있으면 새 키의 이름을 남긴다 */
function renameNameKeys(names: object): Record<string, unknown> {
  const renamed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(names)) {
    const target = renameId(key);
    const newKeyAlreadyNamed = target !== key && Object.hasOwn(names, target);
    if (!newKeyAlreadyNamed) renamed[target] = value;
  }
  return renamed;
}

/**
 * 옛 친구 id로 저장된 프로필 레코드를 새 id로 옮긴다. 저장소에서 읽은 그대로(검사 전)를 받는다.
 * 함께 지내는 캐릭터 값과 지어 준 이름의 키만 바꾸고 이름 값, 고친 시각, 다른 필드는 그대로 둔다.
 * 바꿀 것이 없으면 받은 값을 그대로 돌려준다.
 */
export function migrateLegacyCharacters<T>(record: T): T {
  if (typeof record !== "object" || record === null) return record;
  const { character, names } = record as { character?: unknown; names?: unknown };
  const hasLegacyCharacter = isLegacyId(character);
  const hasLegacyNameKey = typeof names === "object" && names !== null && Object.keys(names).some(isLegacyId);
  if (!hasLegacyCharacter && !hasLegacyNameKey) return record;
  const next: Record<string, unknown> = { ...(record as Record<string, unknown>) };
  if (hasLegacyCharacter) next.character = renameId(character);
  if (hasLegacyNameKey) next.names = renameNameKeys(names);
  return next as T;
}

/** 오늘의 쪽지를 받는가. 끈 적이 없으면 받는다 */
export const notesEnabled = (profiles: readonly Profile[]): boolean => !currentProfile(profiles)?.notesOff;

type ProfileFields = Omit<Profile, "id" | "createdAt" | "updatedAt" | "deletedAt">;

/** 프로필 일부를 바꾼다. 아직 없으면 기본값(후미)으로 만든다. 마디와 기록은 건드리지 않는다 */
export function updateProfile(profile: Profile | undefined, patch: Partial<ProfileFields>, deps: Pick<DomainDeps, "now">): Profile {
  if (profile) return touch(profile, patch, deps.now());
  return { ...newMeta({ now: deps.now, uuid: () => PROFILE_ID }), character: DEFAULT_CHARACTER, ...patch };
}

/** 캐릭터를 바꾼 프로필 */
export const chooseCharacter = (profile: Profile | undefined, character: CharacterId, deps: Pick<DomainDeps, "now">): Profile =>
  updateProfile(profile, { character }, deps);

/** 쪽지를 켜거나 끈 프로필. 켜면 표시를 지워 기본값으로 돌린다 */
export function setNotesEnabled(profile: Profile | undefined, enabled: boolean, deps: Pick<DomainDeps, "now">): Profile {
  const next = updateProfile(profile, enabled ? {} : { notesOff: true }, deps);
  if (!enabled) return next;
  const { notesOff: _off, ...rest } = next;
  return rest;
}

export const yearLettersEnabled = (profiles: readonly Profile[]): boolean => !currentProfile(profiles)?.yearLettersOff;

/** 1년 배달을 켜거나 끈 프로필. 켜면 표시를 지워 기본값으로 돌린다 */
export function setYearLettersEnabled(profile: Profile | undefined, enabled: boolean, deps: Pick<DomainDeps, "now">): Profile {
  const next = updateProfile(profile, enabled ? {} : { yearLettersOff: true }, deps);
  if (!enabled) return next;
  const { yearLettersOff: _off, ...rest } = next;
  return rest;
}

/** 이름 칸에 쓴 글을 저장할 이름으로. 앞뒤 공백을 지우고 최대 글자 수로 자른다. 비면 null(건너뛰기와 같다) */
export function normalizePetName(raw: string): string | null {
  const name = Array.from(raw.trim()).slice(0, PET_NAME_MAX).join("").trim();
  return name || null;
}

/** 지어 준 이름. 없으면 null이고 화면은 언어별 기본 이름을 쓴다 */
export const petName = (profiles: readonly Profile[], character: CharacterId): string | null => currentProfile(profiles)?.names?.[character] ?? null;

/**
 * 환영 한 장을 보일 때. 환영을 넘긴 적이 없고 남긴 기록도 없는 첫 방문에만 보인다.
 * 이미 기록이 있는 사람(환영이 생기기 전부터 쓰던 사람)은 보지 않는다.
 */
export const shouldShowWelcome = (profiles: readonly Profile[], entries: readonly Entry[]): boolean =>
  !currentProfile(profiles)?.welcomedAt && !entries.some((e) => isActive(e) && !e.isSample);

/** 펼친 쪽지 아래 이름 칸을 보일 때. 정하거나 건너뛴 적이 없을 때만이다. 이름 칸이 생기기 전부터 쓰던 사람은 다음에 펴는 쪽지 아래에서 한 번 본다 */
export const shouldAskName = (profiles: readonly Profile[]): boolean => !currentProfile(profiles)?.namePromptDone;

export const completeWelcome = (profile: Profile | undefined, deps: Pick<DomainDeps, "now">): Profile =>
  updateProfile(profile, { welcomedAt: deps.now().toISOString() }, deps);

/** 이름 칸을 끝낸 프로필. 이름이 null이면 건너뛰기라 기본 이름이 남는다 */
export function namePet(profile: Profile | undefined, character: CharacterId, raw: string | null, deps: Pick<DomainDeps, "now">): Profile {
  const name = raw === null ? null : normalizePetName(raw);
  const names = name ? { ...profile?.names, [character]: name } : profile?.names;
  return updateProfile(profile, { namePromptDone: true, ...(names ? { names } : {}) }, deps);
}

/** "오늘은 쉬기"를 누른 프로필. 그날 기록이 없으면 그날은 쉬는 날이고 마디는 자라지 않는다 */
export const restToday = (profile: Profile | undefined, today: LocalDate, deps: Pick<DomainDeps, "now">): Profile => updateProfile(profile, { restedOn: today }, deps);

/** 쉬기를 거둔 프로필("기록하기"를 눌렀을 때) */
export function unrestToday(profile: Profile | undefined, deps: Pick<DomainDeps, "now">): Profile {
  const { restedOn: _rested, ...rest } = updateProfile(profile, {}, deps);
  return rest;
}

/** 오늘 쉬는 중인가. 쉬기를 누른 날이 오늘이고 오늘 기록(예시와 지운 것 제외)이 없을 때다 */
export function isRestingToday(profiles: readonly Profile[], entries: readonly Entry[], today: LocalDate): boolean {
  if (currentProfile(profiles)?.restedOn !== today) return false;
  return !entries.some((e) => isActive(e) && !e.isSample && e.localDate === today);
}
