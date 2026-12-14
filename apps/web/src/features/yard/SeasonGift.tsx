"use client";

import { currentProfile, slotOf, unseenGift, type LocalDate, type SeasonGift as SeasonGiftType, type Wear } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StageScene } from "@/entities/pet/StageScene";
import { useDecorList } from "@/entities/pet/useDecorName";
import { appPath } from "@/shared/lib/appPaths";
import { Sheet } from "@/shared/ui/Sheet";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./SeasonGift.module.css";

/**
 * 계절 선물. 단골 마당을 열면 이 계절의 선물을 받고(결제한 단골이면 결제한 적도 남긴다), 받은 선물은 시트로 한 번 알린다(Figma 252:9549).
 * 알린 순간 보였다고 남기고, 남기지 못해도 이 화면에서 다시 열지 않는다
 */
export function SeasonGift({ regular, paid, today }: { regular: boolean; paid: boolean; today: LocalDate }) {
  const keep = useAppStore((s) => s.keepSeasonGift);
  const see = useAppStore((s) => s.seeSeasonGift);
  const yard = useAppStore((s) => (s.status === "ready" ? currentProfile(s.profiles)?.yard : undefined));
  // 알릴 선물은 단골일 때만 본다. 받은 뒤 알리기 전에 단골이 끝났으면 알리지 않는다
  const gift = regular ? unseenGift(yard, today) : null;
  const [open, setOpen] = useState<SeasonGiftType | null>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (regular) void keep(paid);
  }, [regular, paid, today, keep]);

  useEffect(() => {
    if (!gift || opened.current) return;
    opened.current = true;
    // 알린 뒤 보였다는 기록이 저장되어도 시트는 연 때의 선물을 그린다
    setOpen(gift);
    void see(gift.key);
  }, [gift, see]);

  return open ? <GiftSheet gift={open} onClose={() => setOpen(null)} /> : null;
}

function GiftSheet({ gift, onClose }: { gift: SeasonGiftType; onClose: () => void }) {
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
