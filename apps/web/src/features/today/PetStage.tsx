"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type Ref } from "react";
import { isActive, lengthCm, localDateToDate, SAMPLE_WEEK, type LocalDate, type Milestone } from "@fumineko/domain";
import { Alley, useSky } from "@/entities/pet/Alley";
import { expressionFor, type ExpressionMoment } from "@/entities/pet/expression";
import { Pet } from "@/entities/pet/Pet";
import { PART, partSelector } from "@/entities/pet/parts";
import { useReducedMotion } from "@/entities/pet/useReducedMotion";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "@/shared/lib/formatLength";
import type { GrowthEvent } from "./growthEvent";
import { linkColor } from "@/shared/lib/colors";
import { latestMoodColor, petLinks } from "@/entities/pet/links";
import { LEAD } from "@/entities/pet/useCharacter";
import { linkDetail, segmentOnDate } from "./selectors";
import { useSelectedSegment } from "./useSelectedSegment";
import { NewsEnvelope } from "./NewsEnvelope";
import { SegmentBand } from "./SegmentBand";
import { StageCaption, type TodayChange } from "./StageCaption";
import { focusScrollLeft, type Span } from "./stageScroll";
import { useStageView } from "./useStageView";
import { useNews } from "./useNews";
import styles from "./Today.module.css";

const HAPPY_MS = 1300;
/** 날짜로 갈 때 머리와 말풍선이 무대 가장자리에서 떨어져 있어야 하는 거리 */
const EDGE = 16;
/** 오늘 무대 높이의 정본. 골목 그림이 이 높이로 그려지고, CSS는 --stage-height로 받아 무대와 겹쳐 그리는 자리를 계산한다 */
const STAGE_HEIGHT = 240;

/**
 * 지금까지의 허리를 가로로 밀어 본다. 처음에는 머리(가장 최근 마디) 쪽을 보여 준다.
 * 마디가 늘면(growth) 머리 쪽으로 따라가고, 새 마디를 고르고, 잠깐 기뻐하며 머리 위로 자란 길이가 튀어 오른다.
 * 날짜로 가라는 요청(focus)이 오면 그날 마디를 고르고, 머리와 말풍선이 무대 안에 남는 데까지 그 마디 쪽으로 민다.
 * 오늘 기분을 고르거나 쉬거나 그날 보기를 닫으면 고른 마디를 내려놓고 머리 쪽으로 돌아온다.
 */
export interface DateFocus {
  date: LocalDate;
  seq: number;
}

export function PetStage({
  growth,
  focus,
  face,
  milestone,
  homeSeq = 0,
  detailHidden = false,
  ref,
}: {
  growth: GrowthEvent | null;
  focus: DateFocus | null;
  /** 후미 얼굴을 정하는 오늘의 때. 쪽지 건넴과 큰 목표는 기뻐하는 동안에만 얼굴이 되고, 하늘은 무대가 안다 */
  face: Omit<ExpressionMoment, "sky">;
  /** 이 탭에서 막 보낸 기록으로 넘은 작은 목표. 캡션의 오늘 변화 문장이 알린다 */
  milestone: Milestone | null;
  /** 바뀔 때마다 고른 마디를 내려놓고 머리 쪽(오늘 자리)으로 돌아온다. 그날 시트를 닫을 때 쓴다 */
  homeSeq?: number;
  /** 그날 시트가 그날을 보이는 동안 무대 아래 그날 한 줄을 숨긴다 */
  detailHidden?: boolean;
  ref?: Ref<HTMLElement>;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const links = useMemo(() => petLinks(segments, entries), [segments, entries]);
  // 보조기기가 읽는 마디 이름. 예시 마디는 "예시"라고 따로 부르고, 몇 번째와 전체 수는 예시를 빼고 센다
  const linkLabels = useMemo(() => {
    const samples = new Set(segments.filter((s) => s.isSample).map((s) => s.id));
    const total = links.filter((l) => !samples.has(l.id)).length;
    let real = 0;
    let sample = 0;
    return links.map((l) => (samples.has(l.id) ? t("sample.linkLabel", { index: ++sample }) : t("today.linkLabel", { index: ++real, total })));
  }, [links, segments, t]);
  const moodColor = useMemo(() => latestMoodColor(segments, entries), [segments, entries]);
  const character = LEAD;
  const growthSeq = growth?.seq ?? 0;
  const focusSeq = focus?.seq ?? 0;
  const focusId = useMemo(() => (focus ? (segmentOnDate(segments, focus.date)?.id ?? null) : null), [focus, segments]);
  const { selectedId, pick, clear } = useSelectedSegment(growth, focusSeq, focusId);
  const reduced = useReducedMotion();
  const [calmSeq, setCalmSeq] = useState(0);
  const happy = growthSeq !== calmSeq;
  const scroller = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLParagraphElement>(null);
  const { view, moreLeft, goTo } = useStageView(scroller, links.length, reduced);

  // 처음 그릴 때는 머리 쪽을 보여 준다. 그 뒤로는 마디가 늘 때만 따라가고, 고치기나 다른 탭의 쓰기로는 움직이지 않는다
  useEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth });
  }, []);

  useEffect(() => {
    if (!growthSeq) return;
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth, behavior: "smooth" });
    const timer = setTimeout(() => setCalmSeq(growthSeq), HAPPY_MS);
    return () => clearTimeout(timer);
  }, [growthSeq]);

  // 날짜로 가면 그날 마디 쪽으로 민다. 머리와 말풍선이 무대 가장자리 EDGE 안에 남는 데까지만 밀어 둘이 잘리지 않는다.
  // 페이지 스크롤은 요청한 쪽(TodayScreen)이 한다. 요청이 올 때만 움직이고, 그때의 마디 목록·동작 줄이기 설정을 읽는다
  const centerFocused = useEffectEvent(() => {
    const el = scroller.current;
    const index = links.findIndex((l) => l.id === focusId);
    if (!el || index < 0) return;
    // 무대는 캐릭터를 줄여 그리므로 그림 좌표가 아니라 그려진 우표와 머리, 말풍선의 실제 위치로 잰다(우표가 마디 자리를 대표한다)
    const link = el.querySelector(partSelector(PART.pattern, index));
    if (!link) return;
    const origin = el.getBoundingClientRect().left - el.scrollLeft;
    const span = (n: Element): Span => {
      const r = n.getBoundingClientRect();
      return { left: r.left - origin, right: r.right - origin };
    };
    const keep = [el.querySelector('[data-mark="head"]'), bubbleRef.current].flatMap((n) => (n ? [span(n)] : []));
    const left = focusScrollLeft({ target: span(link), keep, width: el.clientWidth, edge: EDGE });
    el.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  });
  useEffect(() => {
    if (focusSeq) centerFocused();
  }, [focusSeq]);

  // 그날 보기를 닫으면 고른 마디를 내려놓고 머리 쪽(오늘 자리)으로 돌아온다
  const goHome = () => {
    clear();
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth, behavior: reduced ? "auto" : "smooth" });
  };
  // 그날 시트를 닫거나(homeSeq), 오늘 기분을 고르거나 쉬기를 누르면 오늘 자리로 돌아온다. homeSeq는 0에서 시작해 닫을 때만 오른다
  const returnHome = useEffectEvent(goHome);
  useEffect(() => {
    if (homeSeq) returnHome();
  }, [homeSeq]);
  const seen = useRef({ picked: face.picked, resting: face.resting });
  useEffect(() => {
    const before = seen.current;
    seen.current = { picked: face.picked, resting: face.resting };
    const pickedNow = face.picked !== null && face.picked !== before.picked;
    if (pickedNow || (face.resting && !before.resting)) returnHome();
  }, [face.picked, face.resting]);

  const selected = segments.find((s) => s.id === selectedId);
  const sampleOn = useAppStore((s) => s.sample?.on);
  const today = useAppStore((s) => s.today);
  const sky = useSky();
  const realEntries = entries.filter((e) => isActive(e) && !e.isSample);
  const news = useNews();
  const sentToday = realEntries.some((e) => e.localDate === today);
  const bubble = bubbleFor({ sent: realEntries.length > 0, sentToday });
  // 작은 목표는 그날 생긴 마디로 넘었을 때만 오늘 변화다. 자정을 넘긴 화면은 다시 그날의 문장으로 돌아간다
  const change = changeFor({ milestone: growth?.segment.earnedLocalDate === today ? milestone : null, sentToday, resting: face.resting });
  // 쪽지 건넴과 큰 목표는 무대가 기뻐하는 동안만 얼굴이 되고, 그 시간(HAPPY_MS)은 무대가 잰다
  const expression = expressionFor({ ...face, delivering: happy && face.delivering, bigMilestone: happy && face.bigMilestone, sky });
  // 오늘 마디는 아래 "오늘의 기록"이 같은 내용을 보이므로 지난 마디를 고를 때만 한 줄로 펼친다
  const isTodayEntryLink = selected?.source === "daily_entry" && selected.earnedLocalDate === today;

  return (
    <section ref={ref} className={styles.stageWrap} aria-label={t("today.stage")}>
      <div className={styles.print} style={{ "--stage-height": `${STAGE_HEIGHT}px` } as CSSProperties}>
        <div className={styles.alley}>
          <Alley sky={sky} height={STAGE_HEIGHT} />
        </div>
        <div ref={scroller} className={styles.stage}>
          {/* 말풍선은 후미 그림과 함께 무대 스크롤 안에 있어, 무대를 밀면 머리와 같이 움직인다 */}
          <div className={styles.fumi}>
            <Pet
              links={links}
              character={character}
              moodColor={moodColor}
              mood={happy ? (face.hardDay ? "quiet" : "happy") : null}
              expression={expression}
              selectedId={selectedId}
              onSelect={pick}
              linkLabel={(i) => linkLabels[i] ?? ""}
            />
            <div className={styles.bubbleSpot}>
              <p ref={bubbleRef} className={styles.bubble} aria-live={news.shown ? "polite" : undefined}>
                {news.shown ? t(`news.items.${news.id}`) : t(`today.bubble.${bubble}`)}
                <BubbleTail />
              </p>
            </div>
          </div>
        </div>
        {/* 허리가 무대보다 길어 꼬리 쪽에 더 있으면 왼쪽 가장자리를 흐린다 */}
        <div className={styles.moreLeft} data-on={moreLeft} aria-hidden="true" />
        {/* 우체통에 와 있는 후미의 소식. 열면 말풍선이 그날 소식이 되고 봉투는 그날 다시 오지 않는다 */}
        {news.waiting && <NewsEnvelope onOpen={news.open} />}
      </div>
      <StageCaption
        grewKey={growth?.seq}
        length={t("today.length", { length: formatLength(lengthCm(segments), locale) })}
        burst={
          growth && (
            <span key={growth.seq} className={styles.plus} aria-hidden="true">
              {t("today.burst", { length: formatLength(growth.grewCm, locale) })}
            </span>
          )
        }
        change={change}
        end={<SegmentBand links={links} view={view} onGo={goTo} />}
      />
      <div className={styles.detail} aria-live="polite">
        {selected && !isTodayEntryLink && !detailHidden && (
          <>
            <LinkDetailText detail={linkDetail(selected, entries, sampleOn)} />
            <button type="button" className={styles.detailClose} aria-label={t("today.closeDetail")} onClick={goHome}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M2 2 L12 12 M12 2 L2 12" />
              </svg>
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** 캡션의 오늘 변화 문장. 작은 목표를 넘은 기록 직후, 보낸 뒤, 쉬는 날, 보내기 전 순서로 앞의 것이 이긴다 */
function changeFor({ milestone, sentToday, resting }: { milestone: Milestone | null; sentToday: boolean; resting: boolean }): TodayChange {
  if (milestone) return { kind: "milestone", milestone };
  if (sentToday) return { kind: "after" };
  if (resting) return { kind: "rest" };
  return { kind: "before" };
}

type Bubble = "welcome" | "before" | "after";

/** 후미가 말풍선으로 할 말. 처음 온 날(보낸 봉투 없음)은 인사, 오늘 보내기 전과 뒤는 다른 한 줄이다 */
function bubbleFor({ sent, sentToday }: { sent: boolean; sentToday: boolean }): Bubble {
  if (!sent) return "welcome";
  return sentToday ? "after" : "before";
}

/** 말풍선 꼬리. 후미의 입 쪽(오른쪽 아래)을 가리키고, 밑동이 말풍선 테두리를 덮어 한 선으로 잇는다 */
function BubbleTail() {
  return (
    <svg className={styles.bubbleTail} width="22" height="20" viewBox="0 0 22 20" aria-hidden="true">
      <path d="M3 0 L19 18.5 L13 0" />
      <rect x="3.6" y="-0.6" width="8.8" height="3.2" />
    </svg>
  );
}

function LinkDetailText({ detail }: { detail: ReturnType<typeof linkDetail> }) {
  const t = useTranslations();
  const format = useFormatter();
  const date = format.dateTime(localDateToDate(detail.date), { month: "long", day: "numeric" });
  const color = linkColor(detail.kind === "entry" ? detail.mood : detail.kind);
  const title = detail.kind === "entry" ? t(`mood.${detail.mood}`) : detail.kind === "focus" ? t("today.focusLink") : t("today.giftLink");
  return (
    <>
      <i className={styles.dot} style={{ background: color }} aria-hidden="true" />
      <p>
        <b className={styles.detailDate}>{date}</b> {title}
        {detail.kind === "entry" && detail.note && <span className={styles.note}>{detail.note}</span>}
        {detail.kind === "entry" && detail.sampleDay !== undefined && <SampleDayText day={detail.sampleDay} />}
      </p>
    </>
  );
}

/** 예시 마디의 한 줄(있는 날만)과 후미의 예시 답장. 문구는 레코드가 아니라 번역에 있다 */
function SampleDayText({ day }: { day: number }) {
  const t = useTranslations("sample");
  return (
    <>
      {SAMPLE_WEEK[day]?.note && <span className={styles.note}>{t(`notes.${day}`)}</span>}
      <span className={styles.sampleReply}>
        <span className={styles.srOnly}>{t("replyLabel")} </span>
        {t(`replies.${day}`)}
      </span>
    </>
  );
}
