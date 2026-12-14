"use client";

import { boxOf, canPick, currentProfile, SEASON_GIFTS, slotOf, type YardTheme } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useRegular } from "@/entities/dangol/useRegular";
import { DecorThumb, StageScene } from "@/entities/pet/StageScene";
import { useDecorList, useDecorName } from "@/entities/pet/useDecorName";
import { appPath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Box.module.css";

/** 계절 선물로 오는 옷과 마당. 해지한 결제 단골의 안내는 받은 선물을 상자에 있든 없든 모두 적는다 */
const GIFT_ITEMS = SEASON_GIFTS.flatMap((g) => g.items);

/** 제목: 단골이면 고른 것, 결제한 적이 있으면 단골이 끝나서, 체험만 했으면 체험 때 */
const headKey = (regular: boolean, paid: boolean) => {
  if (regular) return "regularHead";
  return paid ? "endedHead" : "trialHead";
};

/**
 * 단골 상자(Figma 체험 끝 252:6456, 결제 단골이 해지한 뒤 256:24279). 단골일 때 골라 본 옷과 마당이 마지막에 입던 것부터 "입던 것" 표시와 함께 있고,
 * 아래 버튼이 단골 창을 연다. 결제한 적이 있으면 지금도 입힐 수 있는 계절 선물을 알린다. 단골이면 꾸미기 화면으로 가는 버튼이다
 */
export function BoxScreen() {
  const t = useTranslations("yard.box");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const regular = useRegular();
  const yard = useAppStore((s) => currentProfile(s.profiles)?.yard);
  const name = useDecorName();
  const list = useDecorList();
  const [door, setDoor] = useState(false);
  const box = boxOf(yard);
  const head = headKey(regular, yard?.paid === true);
  const note = noteOf();

  /** 칸 아래 안내. 단골이면 없고, 결제한 적이 있어 지금도 입힐 수 있는 계절 선물이 있으면(상자에 없어도) 그 이름을, 체험만 했으면 결제한 단골의 계절 선물 안내를 쓴다 */
  function noteOf(): string | null {
    if (regular) return null;
    const kept = GIFT_ITEMS.filter((item) => canPick(yard, false, item));
    if (kept.length > 0) return t("keptNote", { items: list(kept) });
    return yard?.paid ? null : t("trialNote");
  }

  return (
    <>
      <BackHead title={t("title")} backHref={appPath(locale, "/app/me/decorate")} backLabel={tApp("back")} />
      <div className={styles.page}>
        <h2 className={styles.head}>{t(head)}</h2>
        <p className={styles.lead}>{regular ? t("regularLead") : t("lead")}</p>
        {box.length > 0 ? (
          <ul className={styles.grid}>
            {box.map(({ item, worn }) => (
              <li key={item} className={styles.cell}>
                <span className={styles.thumb}>
                  <span className={styles.art} data-slot={slotOf(item)}>
                    {slotOf(item) === "yard" ? (
                      <span className={styles.yardScene}>
                        <StageScene sky="day" glow={false} wear={{ yard: item as YardTheme }} still />
                      </span>
                    ) : (
                      <span className={styles.artScale}>
                        <DecorThumb slot={slotOf(item)} item={item} />
                      </span>
                    )}
                  </span>
                  {worn && <span className={styles.worn}>{t("worn")}</span>}
                </span>
                <span className={styles.name}>{name(item)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.lead}>{t("empty")}</p>
        )}
        {note && <p className={styles.note}>{note}</p>}
        <div className={styles.bottom}>
          {regular ? (
            <Link href={appPath(locale, "/app/me/decorate")} className={styles.cta} data-press>
              {t("go")}
            </Link>
          ) : (
            <button type="button" className={styles.cta} onClick={() => setDoor(true)} data-press>
              {t("again")}
            </button>
          )}
        </div>
      </div>
      {door && <DangolDoor onClose={() => setDoor(false)} />}
    </>
  );
}
