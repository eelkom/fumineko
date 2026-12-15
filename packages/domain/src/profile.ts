import { CHARACTERS, DEFAULT_CHARACTER, type CharacterId } from "./constants";
import type { LocalDate } from "./localDate";
import type { DomainDeps } from "./deps";
import { isActive, newMeta, touch } from "./records";
import type { Entry, Profile, YardState } from "./schema";

/**
 * 프로필은 기기마다 하나다. id를 고정해 두 탭이 함께 처음 써도, 게스트 기록을 계정에 합쳐도
 * 같은 레코드를 덮어쓸 뿐 둘로 갈라지지 않는다. 같은 id끼리는 고친 시각이 늦은 쪽이 남는다.
 */
export const PROFILE_ID = "00000000-0000-4000-8000-00000000b001";

/** 저장된 프로필 가운데 쓰는 것. 없으면 undefined */
export const currentProfile = (profiles: readonly Profile[]): Profile | undefined =>
  profiles.find((p) => p.id === PROFILE_ID && p.deletedAt === undefined);

/** 고른 캐릭터. 고른 적이 없으면 후미. 친구면 짝꿍이다(currentCompanion) */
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

/**
 * 프로필 일부를 바꾼다. 아직 없으면 기본값(후미)으로 만든다. 마디와 기록은 건드리지 않는다.
 * 마당만 바꾸면 마당의 고친 시각을, 그 밖의 칸을 바꾸면(칸을 지우는 고치기도) 설정 고친 시각을 새로 남긴다
 */
export function updateProfile(profile: Profile | undefined, patch: Partial<ProfileFields>, deps: Pick<DomainDeps, "now">): Profile {
  const at = deps.now().toISOString();
  const { yard, ...settings } = patch;
  const yardOnly = "yard" in patch && Object.keys(settings).length === 0;
  const stamped = { ...patch, ...(yard ? { yard: { ...yard, at } } : {}), ...(yardOnly ? {} : { settingsAt: at }) };
  if (profile) return touch(profile, stamped, deps.now());
  return { ...newMeta({ now: deps.now, uuid: () => PROFILE_ID }), character: DEFAULT_CHARACTER, settingsAt: at, ...stamped };
}

const timeOf = (iso: string) => Date.parse(iso);
const settingsTime = (p: Profile) => timeOf(p.settingsAt ?? p.updatedAt);
const yardTime = (p: Profile) => (p.yard ? timeOf(p.yard.at ?? p.updatedAt) : Number.NEGATIVE_INFINITY);

/**
 * 같은 프로필의 두 판을 칸별로 합친다. 마당은 마당 고친 시각이, 그 밖의 칸은 설정 고친 시각이 늦은 쪽을 남긴다.
 * 칸별 시각이 없는 옛 판은 레코드 고친 시각을 그 칸의 시각으로 본다. 칸 시각이 같으면 레코드를 늦게 고친 쪽을, 그것도 같으면 b(서버에서 받은 쪽)를 따른다.
 * 한쪽이 두 칸 모두 이기면 그 판을 그대로 돌려주고, 두 판을 섞었으면 고친 시각을 둘보다 1ms 늦게 해 서버가 새 판으로 받게 한다.
 * 지운 판이 끼면 칸을 나누지 않고 레코드 단위로 늦은 쪽(같으면 b)을 고른다
 */
export function mergeProfile(a: Profile, b: Profile): Profile {
  const later = (time: (p: Profile) => number) => {
    const diff = time(a) - time(b) || timeOf(a.updatedAt) - timeOf(b.updatedAt);
    return diff > 0 ? a : b;
  };
  if (a.deletedAt !== undefined || b.deletedAt !== undefined) return timeOf(a.updatedAt) > timeOf(b.updatedAt) ? a : b;
  const settings = later(settingsTime);
  const yard = later(yardTime);
  const updatedAt = () => new Date(Math.max(timeOf(a.updatedAt), timeOf(b.updatedAt)) + 1).toISOString();
  const { yard: _yard, ...rest } = settings;
  const kept = keptYard(yard.yard, (yard === a ? b : a).yard);
  const merged = settings === yard && kept === yard.yard ? settings : { ...rest, ...(kept ? { yard: kept } : {}), updatedAt: updatedAt() };
  const once = onceMarks(a, b);
  if (ONCE_KEYS.every((key) => merged[key] === once[key])) return merged;
  return { ...merged, ...once, updatedAt: updatedAt() };
}

/**
 * 처음 계정에 붙는 기기가 받을 프로필. 기기에서 막 만든 기본 프로필이 계정 것을 덮지 않게 계정 판을 따르되,
 * 로그인 전에 그 기기에서 골라 본 단골 상자, 받은 계절 선물, 결제한 적, 만난 친구, 더 많이 찬 마음은 지우지 않고 더한다. 계정에 마당이 없으면 기기 마당을 남긴다.
 * 더한 것이 있으면 고친 시각을 둘보다 1ms 늦게 해 서버가 새 판으로 받게 한다
 */
export function joinedProfile(account: Profile, device: Profile | undefined): Profile {
  if (!device?.yard || account.deletedAt !== undefined) return account;
  const yard = account.yard ? keptYard(account.yard, device.yard) : device.yard;
  if (yard === account.yard) return account;
  const updatedAt = new Date(Math.max(timeOf(account.updatedAt), timeOf(device.updatedAt)) + 1).toISOString();
  return { ...account, yard, updatedAt };
}

/** 두 목록을 이긴 쪽 순서로 잇고 진 쪽에만 있는 것을 뒤에 붙인다 */
const union = <T>(win: T[] | undefined, lose: T[] | undefined): T[] | undefined => {
  const extra = (lose ?? []).filter((x) => !win?.includes(x));
  return extra.length > 0 ? [...(win ?? []), ...extra] : win;
};

/** 마음이 a보다 b에서 더 많이 찼는가. 단계가 먼저이고, 같으면 한 번 찬 칸 수(물든 칸과 흐려진 칸)로 본다. 둘 다 줄지 않는 값이라 비운 날 흐려진 칸을 덜 찬 것으로 보지 않는다 */
const heartGrewMore = (a: YardState, b: YardState): boolean => (b.level - a.level || b.cells + b.faded - (a.cells + a.faded)) > 0;

/**
 * 이긴 마당(win)에 더 많이 찬 진 쪽(lose)의 마음을 옮긴다. 그 마음에 이미 센 그날 일도 함께 옮겨 같은 일로 칸이 또 차지 않게 한다.
 * 진 쪽이 앱을 더 늦게 열었으면 연 날과 비운 흔적도 따른다. 이긴 쪽의 옛날 날짜를 두면 진 쪽 기기에서 날마다 연 날이 비운 날이 되어 옮긴 칸이 흐려진다
 */
function withHeartOf(win: YardState, lose: YardState): YardState {
  const { dayOn: _on, dayDone: _done, ...rest } = win;
  const { cells, level, faded, dayOn, dayDone, lastOpenedOn, sulky, leaves, unreadLetters } = lose;
  const yard = { ...rest, cells, level, faded, ...(dayOn ? { dayOn } : {}), ...(dayDone ? { dayDone } : {}) };
  if (!lastOpenedOn || (win.lastOpenedOn && lastOpenedOn <= win.lastOpenedOn)) return yard;
  const { sulky: _sulky, ...opened } = yard;
  return { ...opened, lastOpenedOn, leaves, unreadLetters, ...(sulky ? { sulky } : {}) };
}

/**
 * 늦게 고친 기기의 마당(win)이 이겨도 사라지면 안 되는 것을 진 쪽(lose)에서 더한다.
 * 마음(단계, 물든 칸, 흐려진 칸)은 더 많이 찬 쪽 것을 쓴다(`withHeartOf`). 만난 친구, 단골 상자, 받은 계절 선물은 합집합, 결제한 적은 어느 한쪽이라도 있으면 있고, 알린 선물은 이긴 쪽이 없을 때 진 쪽을 쓴다. 더할 것이 없으면 win을 그대로 돌려준다
 */
function keptYard(win: YardState | undefined, lose: YardState | undefined): YardState | undefined {
  if (!win || !lose) return win;
  const tried = union(win.tried, lose.tried);
  const gifts = union(win.gifts, lose.gifts);
  const giftSeen = win.giftSeen ?? lose.giftSeen;
  const addPaid = lose.paid === true && win.paid !== true;
  const friendsMet = union(win.friendsMet, lose.friendsMet);
  const addHeart = heartGrewMore(win, lose);
  if (tried === win.tried && gifts === win.gifts && giftSeen === win.giftSeen && friendsMet === win.friendsMet && !addPaid && !addHeart) return win;
  return { ...(addHeart ? withHeartOf(win, lose) : win), ...(friendsMet ? { friendsMet } : {}), ...(tried ? { tried } : {}), ...(gifts ? { gifts } : {}), ...(giftSeen ? { giftSeen } : {}), ...(addPaid ? { paid: true } : {}) };
}

/** 한 번만 오는 안내 표시. 설정 칸과 함께 고친 시각을 쓰지만, 설정이 늦은 쪽이 이겨도 어느 기기에서 남겼든 남겨야 다시 오지 않는다 */
const ONCE_KEYS = ["dangolNudgeOn", "dangolNudgeClosed", "appInviteOn", "friendOfferOn"] as const;

// sort는 undefined를 맨 뒤로 보내므로 날짜가 하나라도 있으면 가장 이른 날이 앞에 온다
const earlier = (...days: (LocalDate | undefined)[]): LocalDate | undefined => days.sort()[0];

/** 두 판의 한 번 표시를 합친다. 날짜는 먼저 온 날, 닫았는지는 어느 한쪽이라도 닫았으면 닫은 것이다 */
function onceMarks(a: Profile, b: Profile): Pick<Profile, (typeof ONCE_KEYS)[number]> {
  const dangolNudgeOn = earlier(a.dangolNudgeOn, b.dangolNudgeOn);
  const appInviteOn = earlier(a.appInviteOn, b.appInviteOn);
  const friendOfferOn = earlier(a.friendOfferOn, b.friendOfferOn);
  const closed = a.dangolNudgeClosed === true || b.dangolNudgeClosed === true;
  return { ...(dangolNudgeOn ? { dangolNudgeOn } : {}), ...(appInviteOn ? { appInviteOn } : {}), ...(friendOfferOn ? { friendOfferOn } : {}), ...(closed ? { dangolNudgeClosed: true } : {}) };
}

/** 받은 프로필을 기기 프로필과 칸별로 합쳐, 기기에 쓸 것(기기와 다른 판)만 돌려준다. 기기에 없는 프로필은 받은 그대로다 */
export function pulledProfiles(local: readonly Profile[], remote: readonly Profile[]): Profile[] {
  const mine = new Map(local.map((p) => [p.id, p]));
  const merged = new Map<string, Profile>();
  for (const r of remote) {
    const cur = merged.get(r.id);
    merged.set(r.id, cur ? mergeProfile(cur, r) : r);
  }
  return [...merged.values()].flatMap((r) => {
    const cur = mine.get(r.id);
    if (!cur) return [r];
    const next = mergeProfile(cur, r);
    return JSON.stringify(next) === JSON.stringify(cur) ? [] : [next];
  });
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
