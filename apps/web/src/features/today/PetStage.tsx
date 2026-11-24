"use client";

import { localDateToDate } from "@nobinobi/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { FRAME } from "@nobinobi/pet-geometry";
import type { LocalDate } from "@nobinobi/domain";
import { Pet } from "@/features/pet/Pet";
import { useReducedMotion } from "@/features/pet/useReducedMotion";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "./formatLength";
import type { GrowthEvent } from "./growthEvent";
import { linkDetail, moodColor, petLinks, scarfColor, segmentOnDate } from "./selectors";
import styles from "./Today.module.css";

const HAPPY_MS = 1300;

/**
 * 지금까지의 허리를 가로로 밀어 본다. 처음에는 머리(가장 최근 마디) 쪽을 보여 준다.
 * 마디가 늘면(growth) 머리 쪽으로 따라가고, 새 마디를 고르고, 잠깐 기뻐하며 머리 위로 자란 길이가 튀어 오른다.
 * 날짜로 가라는 요청(focus)이 오면 그날 마디를 골라 무대 가운데로 데려온다.
 */
export interface DateFocus {
  date: LocalDate;
  seq: number;
}

export function PetStage({ growth, focus }: { growth: GrowthEvent | null; focus: DateFocus | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const links = useMemo(() => petLinks(segments, entries), [segments, entries]);
  const scarf = useMemo(() => scarfColor(segments, entries), [segments, entries]);
  const growthSeq = growth?.seq ?? 0;
  const focusSeq = focus?.seq ?? 0;
  const focusId = useMemo(() => (focus ? (segmentOnDate(segments, focus.date)?.id ?? null) : null), [focus, segments]);
  // 마지막으로 바뀐 것이 자람인지 날짜 요청인지 렌더 중에 기억한다(React 권장: props가 바뀔 때 state 맞추기)
  const [latest, setLatest] = useState<{ growthSeq: number; focusSeq: number; source: "growth" | "focus" | null }>({ growthSeq, focusSeq, source: null });
  if (latest.growthSeq !== growthSeq || latest.focusSeq !== focusSeq) {
    setLatest({ growthSeq, focusSeq, source: latest.focusSeq !== focusSeq ? "focus" : "growth" });
  }
  // 사용자가 고른 마디는 그때의 사건 번호와 함께 둔다. 그 뒤 새 마디가 자라거나 날짜로 가면 그쪽이 골라진다
  const [picked, setPicked] = useState<{ id: string; growthSeq: number; focusSeq: number } | null>(null);
  const selectedId =
    picked && picked.growthSeq === growthSeq && picked.focusSeq === focusSeq
      ? picked.id
      : latest.source === "focus"
        ? focusId
        : (growth?.segment.id ?? null);
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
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

  // 날짜로 가면 그날 마디를 무대 가운데로, 무대를 화면 가운데로 데려온다
  useEffect(() => {
    if (!focusSeq || !focusId) return;
    const el = scroller.current;
    const index = links.findIndex((l) => l.id === focusId);
    const behavior = reduced ? "auto" : "smooth";
    if (el && index >= 0) {
      const x = FRAME.rearW + (index + 0.5) * FRAME.linkW;
      el.scrollTo({ left: Math.max(0, x - el.clientWidth / 2), behavior });
    }
    section.current?.scrollIntoView({ block: "center", behavior });
    // 요청이 올 때만 움직인다. 마디 목록이 바뀌어도 다시 움직이지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSeq]);

  const selected = segments.find((s) => s.id === selectedId);

  return (
    <section ref={section} className={styles.stageWrap} aria-label={t("today.stage")}>
      <div className={styles.print}>
        {growth && (
          <span key={growth.seq} className={styles.burst} aria-hidden="true">
            {t("today.burst", { length: formatLength(growth.grewCm, locale) })}
          </span>
        )}
        <div ref={scroller} className={styles.stage}>
          <Pet
            links={links}
            scarfColor={scarf}
            mood={happy ? "happy" : null}
            selectedId={selectedId}
            onSelect={(id) => setPicked({ id, growthSeq, focusSeq })}
            linkLabel={(i, n) => t("today.linkLabel", { index: i + 1, total: n })}
          />
        </div>
      </div>
      <div className={styles.detail} aria-live="polite">
        {selected && <LinkDetailText detail={linkDetail(selected, entries)} />}
      </div>
    </section>
  );
}

function LinkDetailText({ detail }: { detail: ReturnType<typeof linkDetail> }) {
  const t = useTranslations();
  const format = useFormatter();
  const date = format.dateTime(localDateToDate(detail.date), { month: "long", day: "numeric" });
  const color = detail.kind === "entry" ? moodColor(detail.mood) : detail.kind === "focus" ? "var(--color-focus)" : "var(--color-gift)";
  const title = detail.kind === "entry" ? t(`mood.${detail.mood}`) : detail.kind === "focus" ? t("today.focusLink") : t("today.giftLink");
  return (
    <>
      <i className={styles.dot} style={{ background: color }} aria-hidden="true" />
      <p>
        <b>{date}</b> · {title}
        {detail.rarity !== "common" && <span className={styles.badge}>{t(`today.${detail.rarity}`)}</span>}
        {detail.kind === "entry" && detail.note && <span className={styles.note}>{detail.note}</span>}
      </p>
    </>
  );
}
