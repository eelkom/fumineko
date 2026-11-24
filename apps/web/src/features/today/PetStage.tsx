"use client";

import { localDateToDate } from "@nobinobi/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pet } from "@/features/pet/Pet";
import { useAppStore } from "@/store/AppStoreProvider";
import { linkDetail, moodColor, petLinks, scarfColor } from "./selectors";
import styles from "./Today.module.css";

const HAPPY_MS = 1300;

/**
 * 지금까지의 허리를 가로로 밀어 본다. 처음에는 머리(가장 최근 마디) 쪽을 보여 준다.
 * 마디가 늘면 머리 쪽으로 따라가고, 새 마디를 고르고, 잠깐 기뻐한다.
 */
export function PetStage() {
  const t = useTranslations();
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const links = useMemo(() => petLinks(segments, entries), [segments, entries]);
  const scarf = useMemo(() => scarfColor(segments, entries), [segments, entries]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const count = useRef(links.length);

  // 처음 그릴 때는 머리 쪽을 보여 준다. 그 뒤로는 마디가 늘 때만 따라가고, 고치기나 다른 탭의 쓰기로는 움직이지 않는다
  useEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth });
  }, []);

  useEffect(() => {
    const grew = links.length > count.current;
    count.current = links.length;
    if (!grew) return;
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth, behavior: "smooth" });
    setSelectedId(links.at(-1)?.id ?? null);
    setHappy(true);
    const timer = setTimeout(() => setHappy(false), HAPPY_MS);
    return () => clearTimeout(timer);
  }, [links]);

  const selected = segments.find((s) => s.id === selectedId);

  return (
    <section className={styles.stageWrap} aria-label={t("today.stage")}>
      <div className={styles.print}>
        <div ref={scroller} className={styles.stage}>
          <Pet
            links={links}
            scarfColor={scarf}
            mood={happy ? "happy" : null}
            selectedId={selectedId}
            onSelect={setSelectedId}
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
