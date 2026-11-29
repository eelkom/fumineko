"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type Ref } from "react";
import { isActive, lengthCm, localDateToDate, SAMPLE_WEEK, type FriendId, type LocalDate, type Mood } from "@fumineko/domain";
import { Alley, useSky } from "@/features/pet/Alley";
import { Pet } from "@/features/pet/Pet";
import { PART, partSelector } from "@/features/pet/parts";
import { useReducedMotion } from "@/features/pet/useReducedMotion";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "@/shared/formatLength";
import type { GrowthEvent } from "./growthEvent";
import { linkColor } from "@/shared/colors";
import { latestMoodColor, petLinks } from "@/features/pet/links";
import { LEAD, useCompanion } from "@/features/pet/useCharacter";
import { useCompanionName } from "@/features/pet/useCharacterName";
import { linkDetail, segmentOnDate } from "./selectors";
import { useSelectedSegment } from "./useSelectedSegment";
import { Envelope } from "./Envelope";
import { FriendTrace, isStageFriend } from "./FriendTrace";
import { NewsEnvelope } from "./NewsEnvelope";
import { useNews } from "./useNews";
import styles from "./Today.module.css";

const HAPPY_MS = 1300;
/** 오늘 무대 높이의 정본. 골목 그림이 이 높이로 그려지고, CSS는 --stage-height로 받아 무대와 겹쳐 그리는 자리를 계산한다 */
const STAGE_HEIGHT = 240;

/**
 * 지금까지의 허리를 가로로 밀어 본다. 처음에는 머리(가장 최근 마디) 쪽을 보여 준다.
 * 마디가 늘면(growth) 머리 쪽으로 따라가고, 새 마디를 고르고, 잠깐 기뻐하며 머리 위로 자란 길이가 튀어 오른다.
 * 날짜로 가라는 요청(focus)이 오면 그날 마디를 골라 무대 가운데로 데려온다.
 */
export interface DateFocus {
  date: LocalDate;
  seq: number;
}

export function PetStage({
  growth,
  focus,
  letterMood = null,
  friend = null,
  crisisDay = false,
  ref,
}: {
  growth: GrowthEvent | null;
  focus: DateFocus | null;
  letterMood?: Mood | null;
  friend?: FriendId | null;
  /** 위기 신호가 보인 날. 후미는 말풍선으로 말하지 않는다 */
  crisisDay?: boolean;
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
  const companion = useCompanion();
  const companionName = useCompanionName(companion);
  const growthSeq = growth?.seq ?? 0;
  const focusSeq = focus?.seq ?? 0;
  const focusId = useMemo(() => (focus ? (segmentOnDate(segments, focus.date)?.id ?? null) : null), [focus, segments]);
  const { selectedId, pick } = useSelectedSegment(growth, focusSeq, focusId);
  const reduced = useReducedMotion();
  const [calmSeq, setCalmSeq] = useState(0);
  const happy = growthSeq !== calmSeq;
  const scroller = useRef<HTMLDivElement>(null);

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

  // 날짜로 가면 그날 마디를 무대 가운데로 데려온다. 페이지 스크롤은 요청한 쪽(TodayScreen)이 한다.
  // 요청이 올 때만 움직이고, 그때의 마디 목록·동작 줄이기 설정을 읽는다
  const centerFocused = useEffectEvent(() => {
    const el = scroller.current;
    const index = links.findIndex((l) => l.id === focusId);
    if (!el || index < 0) return;
    // 무대는 캐릭터를 줄여 그리므로 그림 좌표가 아니라 그려진 마디의 실제 위치로 잰다
    const link = el.querySelector(partSelector(PART.link, index));
    if (!link) return;
    const box = link.getBoundingClientRect();
    const x = box.left - el.getBoundingClientRect().left + el.scrollLeft + box.width / 2;
    el.scrollTo({ left: Math.max(0, x - el.clientWidth / 2), behavior: reduced ? "auto" : "smooth" });
  });
  useEffect(() => {
    if (focusSeq) centerFocused();
  }, [focusSeq]);

  const selected = segments.find((s) => s.id === selectedId);
  const sampleOn = useAppStore((s) => s.sample?.on);
  const today = useAppStore((s) => s.today);
  const sky = useSky();
  const realEntries = entries.filter((e) => isActive(e) && !e.isSample);
  const news = useNews();
  const bubble = bubbleFor({ crisisDay, sent: realEntries.length > 0, sentToday: realEntries.some((e) => e.localDate === today) });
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
              mood={happy ? "happy" : null}
              selectedId={selectedId}
              onSelect={pick}
              linkLabel={(i) => linkLabels[i] ?? ""}
            />
            {(news.shown || bubble) && (
              <div className={styles.bubbleSpot}>
                <p className={styles.bubble} aria-live={news.shown ? "polite" : undefined}>
                  {news.shown ? t(`news.items.${news.id}`) : t(`today.bubble.${bubble}`)}
                  <BubbleTail />
                </p>
              </div>
            )}
          </div>
        </div>
        {/* 짝꿍: 마디 없는 보통 몸으로 왼쪽 담장 갓돌 위에 앉아 있다. 누르는 곳이 아니다 */}
        {companion && (
          <div className={styles.companion} data-companion={companion} role="img" aria-label={t("today.companion", { name: companionName ?? "" })}>
            <Pet links={[]} character={companion} moodColor={moodColor} />
          </div>
        )}
        {isStageFriend(friend) && (
          <div className={styles.traceBox}>
            <FriendTrace friend={friend} />
          </div>
        )}
        {/* 우체통에 와 있는 후미의 소식. 열면 말풍선이 그날 소식이 되고 봉투는 그날 다시 오지 않는다 */}
        {news.waiting && <NewsEnvelope onOpen={news.open} />}
        {/* 1년 배달 날: 봉투가 꼬리 쪽(왼쪽 밖)에서 미끄러져 와 앞발 앞 바닥 띠 위에 멈춘다 */}
        {letterMood !== null && <Envelope className={styles.letter} color={linkColor(letterMood)} />}
        <p className={styles.lengthCaption}>
          {t("today.length", { length: formatLength(lengthCm(segments), locale) })}
          {growth && (
            <span key={growth.seq} className={styles.plus} aria-hidden="true">
              {t("today.burst", { length: formatLength(growth.grewCm, locale) })}
            </span>
          )}
        </p>
      </div>
      <div className={styles.detail} aria-live="polite">
        {selected && !isTodayEntryLink && <LinkDetailText detail={linkDetail(selected, entries, sampleOn)} />}
      </div>
    </section>
  );
}

type Bubble = "welcome" | "before" | "after";

/** 후미가 말풍선으로 할 말. 위기 신호가 보인 날은 말하지 않고, 처음 온 날(보낸 봉투 없음)은 인사, 오늘 보내기 전과 뒤는 다른 한 줄이다 */
function bubbleFor({ crisisDay, sent, sentToday }: { crisisDay: boolean; sent: boolean; sentToday: boolean }): Bubble | null {
  if (crisisDay) return null;
  if (!sent) return "welcome";
  return sentToday ? "after" : "before";
}

/** 말풍선 꼬리. 후미 머리 쪽(오른쪽 아래)을 가리키고, 밑동이 말풍선 테두리를 덮어 한 선으로 잇는다 */
function BubbleTail() {
  return (
    <svg className={styles.bubbleTail} width="26" height="17" viewBox="0 0 26 17" aria-hidden="true">
      <path d="M4 0 L24 15.5 L16 0" />
      <rect x="4.6" y="-0.6" width="10.8" height="3.2" />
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
