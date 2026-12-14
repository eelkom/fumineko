"use client";

import type { CharacterId, LocalDate, Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import styles from "./Yard.module.css";

/** 마당 찍기 창은 누를 때 받는다 */
const YardShareSheet = dynamic(() => import("@/entities/share/YardShareSheet"), { ssr: false });

/**
 * "후미네 마당" 제목 줄의 찍기. 단골은 마당 찍기 창을 열고, 단골이 아니면 잠긴 채 보여 누르면 단골 창(웹은 "단골은 앱에서 열려요" 시트)을 연다.
 * stage는 창이 숨겨 그릴 멈춘 무대다
 */
export function YardSnapshot({
  regular,
  stage,
  stampFace,
  mood,
  todayLine,
  today,
}: {
  regular: boolean;
  stage: ReactNode;
  stampFace: CharacterId;
  mood: Mood | null;
  todayLine: string | null;
  today: LocalDate;
}) {
  const t = useTranslations("yard");
  const [open, setOpen] = useState<"sheet" | "door" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <button
        type="button"
        className={styles.snap}
        onClick={() => setOpen(regular ? "sheet" : "door")}
        aria-label={regular ? undefined : `${t("snapshot.open")} ${t("decorate.locked")}`}
        data-locked={regular ? undefined : ""}
        data-press
      >
        {t("snapshot.open")}
      </button>
      {open === "sheet" && <YardShareSheet art={stage} stampFace={stampFace} mood={mood} todayLine={todayLine} today={today} onClose={close} />}
      {open === "door" && <DangolDoor onClose={close} />}
    </>
  );
}
