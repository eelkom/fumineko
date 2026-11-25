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

/** 캐릭터를 바꾼 프로필. 마디와 기록은 건드리지 않는다 */
export function chooseCharacter(profile: Profile | undefined, character: CharacterId, deps: Pick<DomainDeps, "now">): Profile {
  if (profile) return touch(profile, { character }, deps.now());
  return { ...newMeta({ now: deps.now, uuid: () => PROFILE_ID }), character };
}
