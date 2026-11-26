import { CHARACTERS, DEFAULT_CHARACTER, type CharacterId } from "./constants";
import type { DomainDeps } from "./deps";
import { newMeta, touch } from "./records";
import type { Profile } from "./schema";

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
