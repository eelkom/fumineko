"use client";

import { MILESTONES, type Milestone } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { formatLength } from "@/shared/lib/formatLength";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import type { GrowthEvent } from "./growthEvent";
import styles from "./GrowthFeedback.module.css";

/** 큰 목표 축하 창. 후미의 최고야 얼굴, 지금 허리, 넘은 목표, 다음 목표 한 줄, "고마워" 하나 */
export default function Celebration({ event, reached, onClose }: { event: GrowthEvent; reached: Milestone; onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const next = MILESTONES[MILESTONES.findIndex((m) => m.id === reached.id) + 1];
  const art = (
    <>
      <CharacterFace character={LEAD} size={72} expression="great" />
      <span className={styles.reached}>{t("celebrate.reached", { length: formatLength(event.lengthCm, locale) })}</span>
    </>
  );
  const lead = next ? t("road.next", { id: next.id, remaining: formatLength(next.cm - event.lengthCm, locale) }) : t("celebrate.last");
  return (
    <Dialog title={t("celebrate.title", { name: t(`milestone.${reached.id}`) })} lead={lead} art={art} centered pop onClose={onClose}>
      <button type="button" className={dialogStyles.primary} autoFocus onClick={onClose}>
        {t("celebrate.thanks")}
      </button>
    </Dialog>
  );
}
