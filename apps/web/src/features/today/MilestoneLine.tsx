"use client";

import type { Milestone } from "@nobinobi/domain";
import { useTranslations } from "next-intl";
import styles from "./NoteCard.module.css";

/** 작은 목표를 넘었을 때 창 대신 쪽지 아래에 두는 한 줄. 쪽지를 꺼도 같은 자리에 남는다 */
export function MilestoneLine({ milestone }: { milestone: Milestone }) {
  const t = useTranslations();
  return <p className={styles.milestone}>{t("note.milestone", { name: t(`milestone.${milestone.id}`) })}</p>;
}
