"use client";

import { slotOf, type SeasonGift, type Wear } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { StageScene } from "@/entities/pet/StageScene";
import { useDecorList } from "@/entities/pet/useDecorName";
import { appPath } from "@/shared/lib/appPaths";
import { Sheet } from "@/shared/ui/Sheet";
import styles from "./SeasonGift.module.css";

/** 받은 계절 선물을 한 번 알리는 시트 */
export function GiftSheet({ gift, onClose }: { gift: SeasonGift; onClose: () => void }) {
  const t = useTranslations("yard.gift");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const list = useDecorList();
  // 무대는 머리와 마당 선물만 입힌다. 목에 두르는 선물은 땅 선 아래로 늘어져 무대 아래 안내를 가려 Figma(252:9621)처럼 감춘다. 이름은 부제에 모두 적는다
  const wear: Wear = Object.fromEntries(gift.items.filter((item) => slotOf(item) !== "neck").map((item) => [slotOf(item), item]));
  const items = list(gift.items);
  return (
    <Sheet
      title={t(gift.season)}
      subtitle={items}
      closeLabel={tApp("close")}
      onClose={onClose}
      footer={
        <Link href={appPath(locale, "/app/me/decorate")} className={styles.go} data-press>
          {t("go")}
        </Link>
      }
    >
      <div className={styles.stage} role="img" aria-label={items}>
        <StageScene sky="day" glow={false} wear={wear} />
      </div>
      <p className={styles.keep}>{t("keep")}</p>
    </Sheet>
  );
}
