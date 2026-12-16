import {
  canAddDailyEntry,
  chooseCharacter as withCharacter,
  currentProfile,
  createEntry,
  createGiftSegments,
  createSampleWeek,
  createSegment,
  editEntry,
  keepNote as withNoteKept,
  repatternSegment,
  isActive,
  notesEnabled,
  mergeRecords,
  mergeHandoff,
  toLocalDate,
  type Handoff,
  type CharacterId,
  type DomainDeps,
  type Entry,
  type LocalDate,
  type Mood,
  type Profile,
  setNotesEnabled as withNotes,
  restToday as withRest,
  unrestToday as withoutRest,
  markLoginPromptShown as withLoginPromptShown,
  closeLoginPrompt as withLoginPromptClosed,
  markHomeScreenHintShown as withHomeScreenHintShown,
  markDangolNudgeShown,
  markFriendOfferShown,
  markAppNoticeShown,
  closeDangolNudge as withDangolNudgeClosed,
  markMoveOutHintShown as withMoveOutHintShown,
  loginPromptAttempt,
  setYearLettersEnabled as withYearLetters,
  setNewsEnabled as withNews,
  type Segment,
  type TimerSession,
  actInYard as withYardAction,
  envelopeInYard,
  firstMetOn,
  greetYard as withYardGreeting,
  openYard as withYardOpened,
  readLetters,
  updateProfile,
  visitYard,
  wearInYard,
  receiveSeasonGift,
  markPaid,
  seeGift,
  type WearSlot,
  type Wear,
  type YardState,
} from "@fumineko/domain";
import { entryCreatedProps, milestonesReachedProps, type Tracker } from "@fumineko/analytics";
import { createStore } from "zustand/vanilla";
import { reportError } from "@/platform/reportError";
import { requestPersistence, type Durability } from "@/platform/storage/persistence";
import type { WebRepository } from "@/platform/storage/types";
import { NO_UTM, type Utm } from "@/platform/analytics/utm";
import { daysSinceFirst, VISIT_KEY } from "./visit";

export type AddEntryResult = { ok: true; entry: Entry; segment: Segment } | { ok: false; reason: "already_today" };
export type EditEntryResult = { ok: true; entry: Entry } | { ok: false; reason: "not_found" };

export interface AppState {
  /** 저장소를 다 읽기 전에는 loading. 화면은 이때 스켈레톤을 그리고 날짜를 계산하지 않는다 */
  status: "loading" | "ready" | "failed";
  today: LocalDate;
  entries: Entry[];
  segments: Segment[];
  timers: TimerSession[];
  /** 기기마다 하나인 프로필. 고른 캐릭터는 `currentCharacter(profiles)`로 읽는다 */
  profiles: Profile[];
  durability: Durability;
  /**
   * 화면에만 보이는 일주일 예시. entries·segments에 isSample 레코드로 섞여 있고 저장소에는 쓰지 않는다.
   * first는 처음 연 사람(예시가 아닌 봉투가 없을 때), replay는 후미 탭에서 다시 보기를 누른 때다. on은 예시를 만든 날
   */
  sample: { mode: "first" | "replay"; on: LocalDate } | null;
  /** 이 탭에서 마지막으로 기록해 생긴 마디. 다른 탭의 기록과 구별해 축하를 한 번만 한다(저장하지 않는다) */
  lastAddedSegmentId: string | null;
  /** 한 번만 실제로 읽는다. 여러 번 불러도 같은 약속을 돌려준다 */
  init(): Promise<void>;
  /** 다른 탭 구독을 끊는다 */
  dispose(): void;
  /** 저장소에서 다시 읽는다. 다른 탭이 쓴 뒤에 부른다 */
  reload(): Promise<void>;
  /** 기기 기록을 비운 뒤 처음 연 앱처럼 시작한다. 선물 마디와 마당을 새로 만들고 예시와 방금 얻은 마디를 잊는다 */
  startOver(): Promise<void>;
  addEntry(input: { mood: Mood; note?: string; yearLetter?: boolean }): Promise<AddEntryResult>;
  /** 판정으로 안 되는 경우는 결과로 돌려주고, 예외는 저장 실패에만 쓴다(addEntry와 같은 모양) */
  editEntry(id: string, input: { mood: Mood; note?: string; yearLetter?: boolean }): Promise<EditEntryResult>;
  /** 그날 받은 쪽지를 간직하거나 푼다. 다른 탭이 지운 기록이면 not_found */
  keepNote(id: string, kept: boolean): Promise<EditEntryResult>;
  /** 짝꿍을 고른다(후미를 고르면 짝꿍이 없다). 프로필 레코드만 쓰고 마디와 기록은 그대로다 */
  chooseCharacter(character: CharacterId): Promise<void>;
  /** 오늘의 쪽지를 켜거나 끈다 */
  setNotesEnabled(enabled: boolean): Promise<void>;
  setYearLettersEnabled(enabled: boolean): Promise<void>;
  /** 후미의 소식을 켜거나 끈다 */
  setNewsEnabled(enabled: boolean): Promise<void>;
  /** "오늘은 쉬기"를 누른다. 오늘 기록이 없으면 오늘은 쉬는 날이고 마디는 자라지 않는다 */
  restToday(): Promise<void>;
  /** 쉬기를 거둔다("기록하기"). 오늘 화면에 기분 칸이 다시 나온다 */
  unrestToday(): Promise<void>;
  /** 오늘 로그인 권유 한 줄이 보였다. 같은 날 여러 번 불러도 한 번으로 센다 */
  noteLoginPromptShown(): Promise<void>;
  /** 로그인 권유를 닫는다. 그날은 다시 보이지 않는다 */
  closeLoginPrompt(): Promise<void>;
  /** 오늘 홈 화면 안내가 보였다. 다시 오지 않는다 */
  noteHomeScreenHintShown(): Promise<void>;
  /** 오늘 바깥 브라우저로 옮기기 안내가 보였다. 다시 오지 않는다 */
  noteMoveOutHintShown(): Promise<void>;
  /** 답장 시트를 닫았다. 첫 답장이면 그날 단골 카드가 온다. 실패해도 화면은 그대로다 */
  noteDangolNudge(): Promise<void>;
  /** 첫 친구 다음 날의 권유가 오늘 보였다고 남긴다. 다시 권하지 않는다 */
  noteFriendOffer(): Promise<void>;
  /** 단골 카드를 닫거나 단골 혜택 보기를 눌렀다. 다시 오지 않는다 */
  closeDangolNudge(): Promise<void>;
  /** 로그인 직후 앱 안내가 보였다. 다시 오지 않는다 */
  noteAppNoticeShown(): Promise<void>;
  /** 예시를 걷는다(다시 보기의 접기). 저장소는 건드리지 않는다 */
  foldSample(): void;
  /** 오늘 답장 시트를 닫았다. 처음 연 사람의 예시는 첫 답장 시트를 닫는 순간 걷는다(시트가 열린 동안 뒤 화면을 바꾸지 않는다) */
  replySheetClosed(): void;
  /** 예시를 다시 보인다. 실기록이 있는 날의 예시는 빼고, 이미 보이면 그대로 둔다 */
  showSample(): void;
  /** 자정이 지나거나 탭이 다시 보일 때 오늘 날짜를 다시 계산한다 */
  refreshToday(): void;
  /** 앱을 연 날의 후미네 마당. 앱을 열 때와 날이 바뀔 때 다른 마당 일보다 먼저 부른다. 실패해도 앱은 그대로 쓴다 */
  openYard(): Promise<void>;
  /** 마당 화면을 열었다. 그날 처음 연 말을 건넬 차례면 true다 */
  greetYard(): Promise<boolean>;
  /** 단골 마당을 열었다. 그날 온 친구를 만난 친구에 더한다. 단골로 확인된 뒤에만 부르고, 같은 날 여러 번 불러도 한 번만 적힌다 */
  meetRegularFriends(): Promise<void>;
  /** 마당에서 한 일 */
  actInYard(action: "pet" | "lightsOff" | "sweep"): Promise<void>;
  /** 우체통의 후미 편지를 읽었다 */
  readYardLetters(): Promise<void>;
  /** 꾸미기 화면에서 한 자리의 옷을 입거나(item) 벗는다(null). 그것을 고를 수 있을 때(canPick)만 부른다 */
  wear<S extends WearSlot>(slot: S, item: Wear[S] | null): Promise<void>;
  /** 단골 마당을 열었다. 이 계절의 선물을 받고, 체험이 아닌 결제로 단골이면(paid) 결제한 적을 남긴다. 단골로 확인된 뒤에만 부른다 */
  keepSeasonGift(paid: boolean): Promise<void>;
  /** 계절 선물을 알렸다 */
  seeSeasonGift(key: string): Promise<void>;
}

const reportUnknown = (error: unknown) => reportError(error instanceof Error ? error : new Error(String(error)));

/** 스토어가 쓰는 분석. 처음 연 날의 채널을 남기는 일도 함께 맡는다 */
export type StoreAnalytics = Pick<Tracker, "track"> & { rememberFirstTouch(utm: Utm, page: "app"): void };

const NO_ANALYTICS: StoreAnalytics = { track: () => {}, rememberFirstTouch: () => {} };

/**
 * 이 탭을 어떻게 열었나. 앱 안 브라우저인지, 이어받기 링크로 왔는지(linked), 그 링크에서 읽은 봉투(망가졌으면 null)
 */
export type Arrival = { inApp: boolean; linked: boolean; handoff: Handoff | null; utm?: Utm };
const DIRECT: Arrival = { inApp: false, linked: false, handoff: null };


/** 스토어 선택. sampleWeek면 처음 연 사람에게 일주일 예시를 보인다(기본으로 꺼져 있고 지금은 웹 앱도 켜지 않는다) */
export type AppStoreOptions = {
  sampleWeek?: boolean;
  /** 방문을 남긴 날을 적어 두는 곳. 없으면(테스트와 Storybook) 방문 이벤트를 남기지 않는다 */
  visitMemory?: { recall(key: string): string | null; remember(key: string, value: string): void };
};

/** 예시가 아닌 봉투가 하나라도 있는가. 없으면 처음 연 사람이라 예시를 보인다 */
const hasRealEntry = (entries: readonly Entry[]) => entries.some((e) => isActive(e) && !e.isSample);

/**
 * 저장되는 앱 데이터의 메모리 뷰(ADR 0006). 액션은 도메인 함수로 다음 레코드를 만들고,
 * 저장소에 다 쓴 뒤에만 상태를 바꾼다. 쓰기가 실패하면 상태는 그대로이고 오류를 던진다.
 * 분석 이벤트는 저장에 성공한 뒤에만 남긴다. 기본은 남기지 않는다(테스트와 Storybook).
 */
export function createAppStore(
  repo: WebRepository,
  deps: DomainDeps,
  analytics: StoreAnalytics = NO_ANALYTICS,
  arrival: Arrival = DIRECT,
  { sampleWeek = false, visitMemory }: AppStoreOptions = {},
) {
  const now = () => toLocalDate(deps.now());

  return createStore<AppState>()((set, get) => {
    let started: Promise<void> | null = null;
    // 화면에만 두는 예시 레코드. 저장소에서 다시 읽은 뒤에도 이것을 덧붙여 보인다
    let sampleRecords: { entries: Entry[]; segments: Segment[] } | null = null;
    const withSample = (data: { entries: Entry[]; segments: Segment[] }) =>
      sampleRecords ? { entries: [...data.entries, ...sampleRecords.entries], segments: [...data.segments, ...sampleRecords.segments] } : data;
    const dropSample = () => {
      sampleRecords = null;
      set((s) => ({ sample: null, entries: s.entries.filter((e) => !e.isSample), segments: s.segments.filter((g) => !g.isSample) }));
    };
    let unsubscribe = () => {};
    const readAll = async () => {
      const [entries, segments, timers, profiles] = await Promise.all([repo.entries.getAll(), repo.segments.getAll(), repo.timers.getAll(), repo.profiles.getAll()]);
      return { entries, segments, timers, profiles };
    };

    // 기기 로컬 날짜가 바뀐 뒤 처음 열 때마다 한 번. 첫 방문 뒤 지난 날수만 남긴다
    // 기기 기억이 막힌 브라우저(앱 안 브라우저 등)에서도 이 탭에서는 하루 한 번이 되게 탭 안에도 적어 둔다
    let visitedOn: LocalDate | null = null;
    const trackVisit = (today: LocalDate, segments: readonly Segment[]) => {
      if (!visitMemory || visitedOn === today || visitMemory.recall(VISIT_KEY) === today) return;
      visitedOn = today;
      visitMemory.remember(VISIT_KEY, today);
      analytics.track("app_visited", { days_since_first: daysSinceFirst(segments, today) });
    };

    // 선물 마디가 아직 없으면 저장한다. 같은 때 처음 연 두 탭이 함께 쓰지 않게 잠근다. 만든 뒤의 마디와 이 탭이 만들었는지를 돌려준다
    const ensureGifts = () =>
      repo.exclusive(async () => {
        const segments = await repo.segments.getAll();
        const gifts = segments.some(isActive) ? [] : createGiftSegments(deps);
        if (gifts.length) await repo.write({ segments: gifts });
        return { segments: [...segments, ...gifts], created: gifts.length > 0 };
      });

    const start = async () => {
      try {
        const data = await readAll();
        // 선물 마디를 이 탭이 실제로 만들었을 때만 첫 방문이다
        const gifted = data.segments.some(isActive) ? null : await ensureGifts();
        if (gifted) data.segments = gifted.segments;
        const firstOpened = gifted?.created ?? false;
        const received = arrival.handoff ? await receiveHandoff(arrival.handoff) : null;
        const added = received?.added ?? false;
        if (received) Object.assign(data, { entries: received.entries, segments: received.segments });
        const today = now();
        if (sampleWeek && !hasRealEntry(data.entries)) {
          sampleRecords = createSampleWeek(deps, today);
          set({ sample: { mode: "first", on: today } });
        }
        set({ ...data, ...withSample(data), today, status: "ready" });
        if (firstOpened) {
          const src = arrival.linked ? "handoff" : "direct";
          const utm = arrival.utm ?? NO_UTM;
          analytics.rememberFirstTouch(utm, "app");
          analytics.track("app_first_opened", { in_app: arrival.inApp, src, ...utm });
        }
        trackVisit(today, data.segments);
        await get().openYard();
        if (arrival.linked) analytics.track("handoff_received", { added });
        unsubscribe = repo.subscribe(() => void get().reload());
        void requestPersistence().then((durability) => set({ durability }));
      } catch (error) {
        reportError(error instanceof Error ? error : new Error(String(error)));
        set({ status: "failed" });
      }
    };

    // 이어받기 링크로 들고 온 봉투를 쓴다. 다른 탭이 방금 기록했을 수 있으니 저장소에서 다시 읽고 판정하고, 쓴 뒤의 기록과 마디를 돌려준다.
    // 쓰지 못하면 null이고 앱은 그대로 연다(봉투는 앱 안 브라우저에 남아 있다)
    const receiveHandoff = (handoff: Handoff) =>
      repo
        .exclusive(async () => {
          const [entries, segments] = await Promise.all([repo.entries.getAll(), repo.segments.getAll()]);
          const fresh = mergeHandoff({ entries, segments }, handoff, now());
          if (fresh.entries.length) await repo.write(fresh);
          return { added: fresh.entries.length > 0, entries: mergeRecords(entries, fresh.entries), segments: mergeRecords(segments, fresh.segments) };
        })
        .catch((error: unknown) => {
          reportError(error instanceof Error ? error : new Error(String(error)));
          return null;
        });

    // 다른 탭이 방금 프로필을 바꿨을 수 있으니 저장소에서 다시 읽고 고친다. 고친 것이 없으면(같은 프로필을 돌려주면) 쓰지 않는다
    const writeProfile = (next: (current: Profile | undefined) => Profile) =>
      repo.exclusive(async () => {
        const profiles = await repo.profiles.getAll();
        const current = currentProfile(profiles);
        const profile = next(current);
        if (profile === current) return;
        await repo.write({ profiles: [profile] });
        // 방금 쓴 프로필은 고친 시각이 같더라도 이것으로 바꿔 끼운다(기록 고치기와 같다)
        set((s) => ({ profiles: [...mergeRecords(s.profiles, profiles).filter((p) => p.id !== profile.id), profile] }));
      });

    // 마당 상태만 고친다. 늘 오늘로 연 마당에서 시작해 날이 바뀐 뒤 다른 마당 일이 먼저 오지 않게 하고, 바뀐 것이 없으면 쓰지 않는다
    const writeYard = (next: (yard: YardState | undefined) => YardState) =>
      writeProfile((p) => {
        const yard = next(p?.yard);
        const unchanged = p !== undefined && JSON.stringify(p.yard) === JSON.stringify(yard);
        return unchanged ? p : updateProfile(p, { yard }, deps);
      });
    const visited = (yard: YardState | undefined) => visitYard(withYardOpened(yard, now()), deps.now(), firstMetOn(get().segments));

    // 기록 하나를 고쳐 쓴다. 다른 탭이 방금 고치거나 지웠을 수 있으니 한 번에 하나씩, 저장소에서 다시 읽고 판정한다.
    // 기분이 바뀌면 그 기록 마디의 무늬도 같은 쓰기로 바꾼다
    const writeEntry = (id: string, next: (current: Entry) => Entry) =>
      repo.exclusive(async (): Promise<EditEntryResult> => {
        const entries = await repo.entries.getAll();
        const current = entries.find((e) => e.id === id && isActive(e));
        if (!current) {
          set((s) => ({ entries: mergeRecords(s.entries, entries) }));
          return { ok: false, reason: "not_found" };
        }
        const updated = next(current);
        const mine = updated.mood === current.mood ? [] : (await repo.segments.getAll()).filter((s) => s.refId === id && isActive(s));
        const repatterned = mine.flatMap((s) => {
          const moved = repatternSegment(s, updated.mood, deps.now());
          return moved === s ? [] : [moved];
        });
        await repo.write({ entries: [updated], ...(repatterned.length ? { segments: repatterned } : {}) });
        if (repatterned.length) set((s) => ({ segments: s.segments.map((seg) => repatterned.find((r) => r.id === seg.id) ?? seg) }));
        // 방금 쓴 레코드는 고친 시각이 같더라도 이것으로 바꿔 끼운다
        set((s) => ({ entries: mergeRecords(s.entries, entries).map((e) => (e.id === id ? updated : e)) }));
        return { ok: true, entry: updated };
      });

    return {
      status: "loading",
      today: "",
      entries: [],
      segments: [],
      timers: [],
      profiles: [],
      durability: "unknown",
      sample: null,
      lastAddedSegmentId: null,

      init() {
        started ??= start();
        return started;
      },

      dispose() {
        unsubscribe();
      },

      async reload() {
        try {
          const data = await readAll();
          // 처음 연 사람의 예시는 다른 탭이 첫 봉투를 보내면 걷는다. 이 탭이 보낸 봉투면 첫 답장을 펼 때까지 둔다
          const otherTabSent = get().sample?.mode === "first" && hasRealEntry(data.entries) && get().lastAddedSegmentId === null;
          if (otherTabSent) {
            sampleRecords = null;
            set({ ...data, sample: null, today: now() });
          } else {
            set({ ...data, ...withSample(data), today: now() });
          }
        } catch (error) {
          // 다시 읽기에 실패해도 지금 보이는 기록은 그대로 둔다
          reportError(error instanceof Error ? error : new Error(String(error)));
        }
      },

      async startOver() {
        sampleRecords = null;
        set({ sample: null, lastAddedSegmentId: null });
        await ensureGifts().catch(reportUnknown);
        await get().reload();
        await get().openYard();
      },

      async addEntry(input) {
        // 판정과 쓰기 사이에 다른 탭이나 두 번째 누름이 끼어들지 못하게 한 번에 하나씩 한다.
        // 다른 탭이 방금 기록했을 수 있으니 저장소에서 다시 읽고 판정한다
        const result = await repo.exclusive(async (): Promise<AddEntryResult> => {
          const entries = await repo.entries.getAll();
          const today = now();
          const check = canAddDailyEntry(entries, today);
          if (!check.ok) {
            // 다른 탭이 먼저 기록했다. 그 기록과 마디를 함께 합쳐 바로 보이게 한다
            const segments = await repo.segments.getAll();
            set((s) => ({ entries: mergeRecords(s.entries, entries), segments: mergeRecords(s.segments, segments), today }));
            return check;
          }
          const entry = createEntry(deps, input);
          const segment = createSegment(deps, { source: "daily_entry", refId: entry.id, mood: input.mood });
          await repo.write({ entries: [entry], segments: [segment] });
          const before = get().segments;
          set((s) => ({ entries: mergeRecords(s.entries, [...entries, entry]), segments: mergeRecords(s.segments, [segment]), today, lastAddedSegmentId: segment.id }));
          trackEntry(analytics, [...entries, entry], entry, today, before, get().segments);
          // 펼 답장이 없는 첫 봉투(쪽지를 끈 사람)는 보낸 순간 예시를 걷는다
          if (get().sample?.mode === "first" && !notesEnabled(get().profiles)) dropSample();
          return { ok: true, entry, segment };
        });
        // 오늘 봉투로 후미 마음 점수를 센다. 마당을 못 고쳐도 보낸 봉투는 그대로다
        if (result.ok) await writeYard((yard) => envelopeInYard(withYardOpened(yard, now()), result.entry, deps.now())).catch(reportUnknown);
        return result;
      },

      editEntry(id, input) {
        // 다른 탭이 지운 기록은 고치지 않는다
        return writeEntry(id, (current) => editEntry(current, input, deps.now()));
      },

      keepNote(id, kept) {
        return writeEntry(id, (current) => withNoteKept(current, kept, deps.now()));
      },

      chooseCharacter(character) {
        return writeProfile((p) => withCharacter(p, character, deps));
      },

      setNotesEnabled(enabled) {
        return writeProfile((p) => withNotes(p, enabled, deps));
      },

      setYearLettersEnabled(enabled) {
        return writeProfile((p) => withYearLetters(p, enabled, deps));
      },

      setNewsEnabled(enabled) {
        return writeProfile((p) => withNews(p, enabled, deps));
      },

      restToday() {
        return writeProfile((p) => withRest(p, get().today, deps));
      },

      unrestToday() {
        return writeProfile((p) => withoutRest(p, deps));
      },

      async noteLoginPromptShown() {
        // 회차는 쓰기 안에서 읽은 프로필로 정한다(다른 탭이 먼저 남겼으면 새 회차가 아니다)
        let attempt = null as number | null;
        await writeProfile((p) => {
          const today = get().today;
          if (p?.loginPromptOn !== today) attempt = loginPromptAttempt(p, today);
          return withLoginPromptShown(p, today, deps);
        });
        if (attempt !== null) analytics.track("login_prompt_shown", { attempt });
      },

      async closeLoginPrompt() {
        await writeProfile((p) => withLoginPromptClosed(p, get().today, deps));
        analytics.track("login_prompt_dismissed", {});
      },

      noteHomeScreenHintShown() {
        return writeProfile((p) => withHomeScreenHintShown(p, get().today, deps));
      },

      noteMoveOutHintShown() {
        return writeProfile((p) => withMoveOutHintShown(p, get().today, deps));
      },

      noteDangolNudge() {
        return writeProfile((p) => markDangolNudgeShown(p, get().today, deps)).catch(reportUnknown);
      },

      noteFriendOffer() {
        return writeProfile((p) => markFriendOfferShown(p, get().today, deps)).catch(reportUnknown);
      },

      closeDangolNudge() {
        return writeProfile((p) => withDangolNudgeClosed(p, deps)).catch(reportUnknown);
      },

      noteAppNoticeShown() {
        return writeProfile((p) => markAppNoticeShown(p, get().today, deps)).catch(reportUnknown);
      },

      foldSample() {
        if (get().sample) dropSample();
      },

      replySheetClosed() {
        if (get().sample?.mode === "first") dropSample();
      },

      showSample() {
        if (get().sample) return;
        const today = get().today;
        const realDays = new Set(get().entries.filter((e) => isActive(e) && !e.isSample).map((e) => e.localDate));
        const week = createSampleWeek(deps, today);
        const entries = week.entries.filter((e) => !realDays.has(e.localDate));
        const kept = new Set(entries.map((e) => e.id));
        sampleRecords = { entries, segments: week.segments.filter((g) => g.refId !== undefined && kept.has(g.refId)) };
        set((s) => ({ sample: { mode: "replay", on: today }, ...withSample({ entries: s.entries, segments: s.segments }) }));
      },

      refreshToday() {
        const today = now();
        if (today === get().today) return;
        set({ today });
        trackVisit(today, get().segments);
        // 날이 바뀌었으면 마당도 그날로 연다(비운 날 흔적, 오늘 후미네 비우기). 실패해도 화면은 그대로다
        void get().openYard();
      },

      openYard() {
        return writeYard(visited).catch(reportUnknown);
      },

      async greetYard() {
        // writeYard는 저장소를 잠근 채 고치기를 한 번만 부르므로, 그 안에서 고른 답을 밖으로 꺼낸다
        let first = false;
        await writeYard((yard) => {
          const greeted = withYardGreeting(visited(yard), now());
          first = greeted.first;
          return greeted.state;
        });
        return first;
      },

      meetRegularFriends() {
        return writeYard((yard) => visitYard(withYardOpened(yard, now()), deps.now(), firstMetOn(get().segments), { regular: true })).catch(reportUnknown);
      },

      actInYard(action) {
        return writeYard((yard) => withYardAction(withYardOpened(yard, now()), action, deps.now())).catch(reportUnknown);
      },

      readYardLetters() {
        return writeYard((yard) => readLetters(withYardOpened(yard, now()))).catch(reportUnknown);
      },

      wear(slot, item) {
        return writeYard((yard) => wearInYard(withYardOpened(yard, now()), slot, item)).catch(reportUnknown);
      },

      keepSeasonGift(paid) {
        return writeYard((yard) => {
          const gifted = receiveSeasonGift(withYardOpened(yard, now()), now());
          return paid ? markPaid(gifted) : gifted;
        }).catch(reportUnknown);
      },

      seeSeasonGift(key) {
        return writeYard((yard) => seeGift(withYardOpened(yard, now()), key)).catch(reportUnknown);
      },
    };
  });
}

export type AppStore = ReturnType<typeof createAppStore>;

/** 기록을 남긴 뒤의 활성화 이벤트. 숫자는 예시와 지운 기록을 빼고 센다 */
function trackEntry(
  analytics: Pick<Tracker, "track">,
  entries: readonly Entry[],
  entry: Entry,
  today: LocalDate,
  before: readonly Segment[],
  after: readonly Segment[],
) {
  const props = entryCreatedProps(entries, entry, today);
  if (props) analytics.track("entry_created", props);
  for (const reached of milestonesReachedProps(before, after)) analytics.track("milestone_reached", reached);
}
