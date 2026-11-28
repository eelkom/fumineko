"use client";

import { visitingFriend, hardMoodRunStart, keepSafeNotice, yearLetterFor, yearLettersEnabled, isCrisisDay, noteFor, notesEnabled, pickRecall, type KeepSafeNotice, type LocalDate } from "@fumineko/domain";
import { currentKeepSafeWay } from "@/shared/keepSafe/keepSafe";
import { useIsRestingToday } from "@/shared/useRestToday";
import { useEffect, useMemo, useRef, useState } from "react";
import { LEAD, useCompanion } from "@/features/pet/useCharacter";
import { useReducedMotion } from "@/features/pet/useReducedMotion";
import { SampleNotice } from "@/shared/SampleNotice";
import { useAppStore, useCanLogin, useSignedIn } from "@/store/AppStoreProvider";
import { EntryPanel } from "./EntryPanel";
import { GrowthFeedback } from "./GrowthFeedback";
import { growthNotice, useGrowthEvent } from "./growthEvent";
import { HardDaysNudge } from "./HardDaysNudge";
import { HelpCard } from "./HelpCard";
import { KeepSafeLine } from "./KeepSafeLine";
import { LoginPromptLine } from "./LoginPromptLine";
import { MilestoneLine } from "./MilestoneLine";
import { MoveOutLine } from "./MoveOutLine";
import { NoteCard } from "./NoteCard";
import { PetStage, type DateFocus } from "./PetStage";
import { RecallCard } from "./RecallCard";
import { entryOn } from "./selectors";
import { TodayHeader } from "./TodayHeader";
import { YearLetterCard } from "./YearLetterCard";
import styles from "./Today.module.css";

/**
 * 오늘 화면. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다.
 * initialFocusDate를 받으면(마이페이지 기록 목록에서 온 경우) 처음부터 그날 마디를 고른다.
 */
export function TodayScreen({ initialFocusDate }: { initialFocusDate?: LocalDate | undefined } = {}) {
  const segments = useAppStore((s) => s.segments);
  const growth = useGrowthEvent(segments);
  // 그날로 가라는 요청. 같은 날을 다시 눌러도 다시 가도록 번호를 붙인다
  const [focus, setFocus] = useState<DateFocus | null>(initialFocusDate ? { date: initialFocusDate, seq: 1 } : null);
  const stage = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const focusDate = (date: LocalDate) => {
    setFocus((f) => ({ date, seq: (f?.seq ?? 0) + 1 }));
    stage.current?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  };
  // 처음부터 고를 날이 있으면 무대가 보이게 한 번 내린다(화면을 그린 뒤라 effect에서)
  useEffect(() => {
    if (initialFocusDate) stage.current?.scrollIntoView({ block: "center" });
  }, [initialFocusDate]);
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const recall = useMemo(() => pickRecall(entries, today), [entries, today]);
  const recordedToday = useMemo(() => entryOn(entries, today) !== undefined, [entries, today]);
  // 회상은 오늘 기분을 고르기 전에만 보인다. 고른 날짜를 들고 있어 날이 바뀌면 다시 보인다
  const [pickedOn, setPickedOn] = useState<LocalDate | null>(null);
  // 1년 배달이 오는 날은 회상을 쉬고 그 자리를 봉투 카드가 쓴다. 1년에 한 번이라 기분을 고르거나 기록해도 남고,
  // 나중에 열기나 닫기로 접은 날짜만 들고 있다(저장하지 않아 그날 다시 열면 다시 온다)
  const lettersOn = useAppStore((s) => yearLettersEnabled(s.profiles));
  const letter = useMemo(() => (lettersOn ? yearLetterFor(entries, today) : null), [lettersOn, entries, today]);
  const [letterDoneOn, setLetterDoneOn] = useState<LocalDate | null>(null);
  const showLetterSlot = letter !== null && letterDoneOn !== today;
  // 편지가 오는 날은 카드를 접은 뒤에도 회상을 쉰다
  const recallSlotTaken = letter !== null;
  // 쉬기를 누른 오늘도 회상을 쉰다
  const resting = useIsRestingToday();
  const showRecall = recall !== null && !recallSlotTaken && !recordedToday && !resting && pickedOn !== today;
  // 쪽지는 오늘 날짜에 펼친 것만 펼친 채로 둔다. 날짜가 바뀌면 새 쪽지는 접혀 온다
  const [openedOn, setOpenedOn] = useState<LocalDate | null>(null);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  // 위기 신호가 보인 날은 쪽지 대신 도움받을 곳 카드다. 판정은 기기 안에서만 하고 어디에도 보내지 않는다
  const showHelp = useMemo(() => isCrisisDay(entries, today), [entries, today]);
  const runStart = useMemo(() => hardMoodRunStart(entries, today), [entries, today]);
  // 1년 배달을 끈 사람에게는 첫날에도 1년 뒤 약속을 하지 않는다
  const noteId = useMemo(() => (notesOn && !showHelp ? noteFor(entries, today, { promise: lettersOn }) : null), [notesOn, showHelp, entries, today, lettersOn]);
  const lastAdded = useAppStore((s) => s.lastAddedSegmentId);
  const { mine, small } = growthNotice(growth, lastAdded);
  const noteOpened = openedOn === today;
  // 답장 시트를 닫으면(쪽지가 펴진 채로 남는다) 스토어에 알린다. 처음 연 사람의 예시는 이때 말없이 걷힌다
  const replySheetClosed = useAppStore((s) => s.replySheetClosed);
  const openNote = () => {
    setOpenedOn(today);
    replySheetClosed();
  };
  // 기록한 날 쪽지 아래에 기록 지키기 안내가 하루 하나 온다. 처음 기록한 날은 로그인 권유(앱 안 브라우저면 옮기기 안내), 다음 기록한 날은 홈 화면 안내다
  const canLogin = useCanLogin();
  const signedIn = useSignedIn();
  // 앱 안 브라우저면 처음 기록한 날 바깥 브라우저로 옮기기 안내가 먼저 온다
  const [way] = useState(currentKeepSafeWay);
  const canHomeScreen = way !== null;
  const inApp = way === "inApp";
  const profiles = useAppStore((s) => s.profiles);
  const notice = useMemo(() => keepSafeNotice({ entries, profiles, today, canLogin, signedIn, canHomeScreen, inApp }), [entries, profiles, today, canLogin, signedIn, canHomeScreen, inApp]);
  // 오늘 기록한 뒤 들른 친구 하나. 짝꿍이 있으면 짝꿍을 빼고, 없으면 세 친구 가운데 고른다(후미를 넘기면 아무도 빠지지 않는다).
  // 흔적은 저장하지 않고 그날 화면에만 있어, 짝꿍을 바꾸면 그날 흔적도 새 짝꿍을 뺀 친구로 다시 고른다.
  // 소바와 유즈는 무대에, 포테는 펼친 쪽지 서명 옆에 흔적을 남긴다
  const companion = useCompanion();
  const besideFumi = companion ?? LEAD;
  const friend = useMemo(() => visitingFriend({ entries, segments, character: besideFumi, notesOn }, today), [entries, segments, besideFumi, notesOn, today]);
  // 위기 신호가 보인 날은 도움 카드만 두고 편지는 보이지 않는다
  const showLetter = showLetterSlot && !showHelp;
  // 기록으로 큰 목표를 넘으면 축하 창은 그 기록의 쪽지를 편 뒤에 연다. 쪽지가 없거나 기록이 아닌 마디면 바로 열고,
  // 위기 신호가 보인 날은 열지 않는다
  const canCelebrate = !showHelp && (noteId === null || noteOpened || mine?.segment.source !== "daily_entry");
  return (
    <div className={styles.screen}>
      <TodayHeader onFocusDate={focusDate} />
      <PetStage ref={stage} growth={growth} focus={focus} letterMood={showLetter && letter ? letter.entry.mood : null} friend={friend} crisisDay={showHelp} />
      <SampleNotice />
      {showHelp && <HelpCard />}
      {noteId && <NoteCard noteId={noteId} today={today} stage={stage} postmark={friend === "pote"} opened={noteOpened} onOpen={openNote} arrivedSeq={mine?.segment.source === "daily_entry" ? mine.seq : 0} />}
      {noteId && noteOpened && <KeepSafeSlot notice={notice} />}
      {small && !showHelp && <MilestoneLine key={mine?.seq} milestone={small} />}
      {runStart && !showHelp && <HardDaysNudge key={runStart} runStart={runStart} />}
      <EntryPanel onMood={() => setPickedOn(today)} />
      {showLetter && letter && <YearLetterCard date={letter.date} entry={letter.entry} onDismiss={() => setLetterDoneOn(today)} />}
      {showRecall && <RecallCard recall={recall} onFocusDate={focusDate} />}
      <GrowthFeedback growth={growth} canCelebrate={canCelebrate} />
    </div>
  );
}

/** 펼친 쪽지 아래 기록 지키기 안내 자리. 하루에 하나만 온다 */
function KeepSafeSlot({ notice }: { notice: KeepSafeNotice }) {
  if (notice === "moveOut") return <MoveOutLine />;
  if (notice === "login") return <LoginPromptLine />;
  if (notice === "homeScreen") return <KeepSafeLine />;
  return null;
}
