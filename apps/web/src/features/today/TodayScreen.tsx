"use client";

import { HARD_MOOD, noteFor, notesEnabled, pickRecall, type KeepSafeNotice, type LocalDate, type Mood } from "@fumineko/domain";
import { useIsRestingToday } from "@/store/useRestToday";
import { useMemo, useRef, useState } from "react";
import { LazyDaySheet } from "@/entities/day/LazyDaySheet";
import { useReducedMotion } from "@/entities/pet/useReducedMotion";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryPanel } from "./EntryPanel";
import { GrowthFeedback } from "./GrowthFeedback";
import { growthNotice, useGrowthEvent } from "./growthEvent";
import { DangolNudgeSlot, useNoteDangolNudge } from "./DangolNudgeSlot";
import { LazyKeepSafeLine, LazyLoginPromptLine, LazyMoveOutLine, LazyNewsAlertLine, usePreloadNoticeLines } from "./LazyNoticeLines";
import { NoteCard } from "./NoteCard";
import { PetStage, type DateFocus } from "./PetStage";
import { RecallCard } from "./RecallCard";
import { ReturningLoginLine } from "./ReturningLoginLine";
import { entryOn } from "./selectors";
import { TodayHeader } from "./TodayHeader";
import { useKeepSafe } from "./useKeepSafe";
import { useNewsAlertAsk } from "./useNewsAlertAsk";
import styles from "./Today.module.css";

/**
 * 오늘 화면. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다.
 * 날짜 띠나 회상을 누르면 그날 시트가 열리고, 무대는 그날 마디 쪽으로 밀린다. 시트에서 날을 넘기면 무대도 따라가고, 닫으면 오늘 자리로 돌아온다.
 */
export function TodayScreen() {
  const segments = useAppStore((s) => s.segments);
  const growth = useGrowthEvent(segments);
  // 그날로 가라는 요청. 같은 날을 다시 눌러도 다시 가도록 번호를 붙인다
  const [focus, setFocus] = useState<DateFocus | null>(null);
  // 그날 시트를 처음 연 날. 닫혀 있으면 null
  const [sheetDay, setSheetDay] = useState<LocalDate | null>(null);
  // 그날 시트를 닫으면 무대를 오늘 자리로 돌리라는 번호
  const [homeSeq, setHomeSeq] = useState(0);
  const stage = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const focusDate = (date: LocalDate) => {
    setFocus((f) => ({ date, seq: (f?.seq ?? 0) + 1 }));
    stage.current?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  };
  const openDaySheet = (date: LocalDate) => {
    focusDate(date);
    setSheetDay(date);
  };
  // 시트를 닫으면 무대가 그날 마디에 남지 않도록 고른 날을 지우고(같은 렌더에서 그날 한 줄이 비친다) 오늘 자리로 돌린다
  const closeDaySheet = () => {
    setSheetDay(null);
    setFocus(null);
    setHomeSeq((n) => n + 1);
  };
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const recall = useMemo(() => pickRecall(entries, today), [entries, today]);
  const todays = useMemo(() => entryOn(entries, today), [entries, today]);
  const recordedToday = todays !== undefined;
  // 회상은 오늘 기분을 고르기 전에만 보인다. 고른 날짜를 들고 있어 날이 바뀌면 다시 보인다
  const [picked, setPicked] = useState<{ on: LocalDate; mood: Mood } | null>(null);
  const pickedToday = picked?.on === today;
  // 쉬기를 누른 오늘도 회상을 쉰다
  const resting = useIsRestingToday();
  const showRecall = recall !== null && !recordedToday && !resting && !pickedToday;
  // 쪽지는 오늘 날짜에 펼친 것만 펼친 채로 둔다. 날짜가 바뀌면 새 쪽지는 접혀 온다
  const [openedOn, setOpenedOn] = useState<LocalDate | null>(null);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  // 1년 배달이 화면에 없으므로 첫날에도 1년 뒤 약속을 하지 않는다
  const noteId = useMemo(() => (notesOn ? noteFor(entries, today, { promise: false }) : null), [notesOn, entries, today]);
  const lastAdded = useAppStore((s) => s.lastAddedSegmentId);
  const { mine, small, big } = growthNotice(growth, lastAdded);
  const noteOpened = openedOn === today;
  // 답장 시트를 닫으면(쪽지가 펴진 채로 남는다) 스토어에 알린다. 처음 연 사람의 예시는 이때 말없이 걷힌다
  const replySheetClosed = useAppStore((s) => s.replySheetClosed);
  // 첫 답장 시트를 닫은 날 탭 바 위에 단골 카드가 한 번 온다
  const noteDangolNudge = useNoteDangolNudge();
  const onReplyClosed = () => {
    setOpenedOn(today);
    replySheetClosed();
    noteDangolNudge();
  };
  // 기록한 날 쪽지 아래에 기록 지키기 안내가 하루 하나 온다. 처음 기록한 날은 로그인 권유, 다음 기록한 날은 홈 화면 안내다.
  // 쪽지를 끈 사람은 펼 쪽지가 없어 봉투를 보낸 직후 쪽지 자리에 온다
  const keepSafeReady = notesOn ? noteId !== null && noteOpened : true;
  const { notice, loginBlocked } = useKeepSafe(keepSafeReady);
  // 막혀 돌아온 화면은 쪽지를 펴기 전까지 Chrome 안내를 보이고, 쪽지를 펴면 그날의 안내 자리로 돌아간다. 쪽지를 끈 사람은 펼 쪽지가 없어 Chrome 안내가 남는다
  const noteFlowDone = notesOn && noteOpened;
  const showBlocked = loginBlocked && !noteFlowDone;
  const showKeepSafe = keepSafeReady && !showBlocked;
  // 안내는 봉투를 보내고 답장을 편 뒤에 오므로 기분을 고를 때부터 받아 둔다
  usePreloadNoticeLines(pickedToday || recordedToday || showBlocked);
  // 앱에서 소식 알림을 묻는 날은 그 물음이 기록 지키기 안내 자리를 쓴다
  const newsAsk = useNewsAlertAsk();
  // 기록으로 큰 목표를 넘으면 축하 창은 그 기록의 쪽지를 편 뒤에 연다. 쪽지가 없거나 기록이 아닌 마디면 바로 연다
  const canCelebrate = noteId === null || noteOpened || mine?.segment.source !== "daily_entry";
  // 후미 얼굴을 정하는 오늘의 때. 기분 얼굴은 새 기록 폼에서 고른 동안만이고, 쪽지 건넴과 큰 목표는 무대가 기뻐하는 순간에만 얼굴이 된다
  const sentNow = mine?.segment.source === "daily_entry";
  const delivered = sentNow && noteId !== null;
  const pickingNow = pickedToday && !recordedToday && !resting;
  const face = {
    picked: pickingNow ? picked.mood : null,
    delivering: delivered,
    bigMilestone: sentNow && big !== null,
    hardDay: todays?.mood === HARD_MOOD,
    resting,
  };
  return (
    <div className={styles.screen}>
      <TodayHeader onOpenDay={openDaySheet} />
      <PetStage ref={stage} growth={growth} focus={focus} face={face} milestone={small} homeSeq={homeSeq} detailHidden={sheetDay !== null} />
      {noteId && <NoteCard noteId={noteId} today={today} stage={stage} opened={noteOpened} onOpen={onReplyClosed} arrivedSeq={mine?.segment.source === "daily_entry" ? mine.seq : 0} />}
      {showBlocked && <LazyMoveOutLine blocked />}
      {/* 오늘 소식 알림에 답했으면(answered) 그 자리는 그날 비고, 기록 지키기 안내는 다음 봉투를 보낸 날로 밀린다 */}
      {showKeepSafe && newsAsk === "ask" && <LazyNewsAlertLine />}
      {showKeepSafe && newsAsk === null && <KeepSafeSlot notice={notice} />}
      <EntryPanel onMood={(mood) => setPicked(mood ? { on: today, mood } : null)} />
      <ReturningLoginLine />
      {showRecall && <RecallCard recall={recall} onOpenDay={openDaySheet} />}
      {sheetDay && <LazyDaySheet initialDate={sheetDay} onDateChange={focusDate} onClose={closeDaySheet} />}
      <GrowthFeedback growth={growth} canCelebrate={canCelebrate} />
      <DangolNudgeSlot />
    </div>
  );
}

/** 펼친 쪽지 아래(쪽지를 끈 사람은 쪽지 자리) 기록 지키기 안내 자리. 하루에 하나만 온다 */
function KeepSafeSlot({ notice }: { notice: KeepSafeNotice }) {
  if (notice === "moveOut") return <LazyMoveOutLine />;
  if (notice === "login") return <LazyLoginPromptLine />;
  if (notice === "homeScreen") return <LazyKeepSafeLine />;
  return null;
}
