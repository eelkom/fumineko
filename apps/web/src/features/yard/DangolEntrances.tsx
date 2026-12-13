"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { Pet } from "@/entities/pet/Pet";
import { DECOR_ART, DECOR_ITEMS, DECOR_PLACE, FUMI_HEIGHT, type DecorItem } from "./decorArt";
import styles from "./Dangol.module.css";

/**
 * 무료 마당 맨 아래의 단골 입구. 잠긴 꾸미기 칸(흐린 첫 벌 다섯 가지와 자물쇠, 제목 옆 이모티콘, 아래 단골 혜택 보기)과 "후미네 마당이 북적여요" 카드다.
 * 어느 쪽을 눌러도 단골 창을 연다. 결제할 수 있는 앱은 결제 화면, 결제가 없는 웹은 "단골은 앱에서 열려요" 시트다
 */
export function DangolEntrances() {
  const t = useTranslations("yard");
  const [open, setOpen] = useState(false);
  const decorId = useId();
  const cardId = useId();
  const show = () => setOpen(true);
  return (
    <>
      <section className={styles.decorate} aria-labelledby={decorId}>
        <div className={styles.decorHead}>
          <h3 id={decorId} className={styles.decorTitle}>
            {t("decorate.title")}
          </h3>
          <button type="button" className={styles.emoticon} onClick={show} aria-label={`${t("decorate.emoticon")} ${t("decorate.locked")}`} data-press>
            {t("decorate.emoticon")}
          </button>
        </div>
        <ul className={styles.items}>
          {DECOR_ITEMS.map((item) => (
            <li key={item}>
              <button type="button" className={styles.item} onClick={show} aria-label={`${t(`decorate.items.${item}`)} ${t("decorate.locked")}`} data-press>
                <DecorThumb item={item} />
                <span className={styles.itemName} aria-hidden="true">
                  {t(`decorate.items.${item}`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className={styles.benefits} onClick={show} data-press>
          {t("decorate.benefits")}
        </button>
      </section>

      <section className={styles.card} aria-labelledby={cardId}>
        <p className={styles.eyebrow}>{t("dangolCard.eyebrow")}</p>
        <h3 id={cardId} className={styles.cardTitle}>
          {t("dangolCard.title")}
        </h3>
        <p className={styles.cardBody}>{t("dangolCard.body")}</p>
        <button type="button" className={styles.cta} onClick={show} data-press>
          {t("dangolCard.cta")}
        </button>
      </section>

      {open && <DangolDoor onClose={() => setOpen(false)} />}
    </>
  );
}

/** 잠긴 꾸미기 칸 그림. 짧은 후미 위에 소품을 얹고 귀퉁이에 자물쇠를 둔다. 썸네일의 후미는 기본 기분 색이다 */
function DecorThumb({ item }: { item: DecorItem }) {
  const { fumi, item: box } = DECOR_PLACE[item];
  return (
    <span className={styles.thumb} aria-hidden="true">
      <span className={styles.thumbFumi} style={{ left: fumi.x, top: fumi.y, height: FUMI_HEIGHT }}>
        <Pet links={[]} moodColor="var(--color-mood-4)" />
      </span>
      <svg className={styles.thumbItem} style={{ left: box.x, top: box.y }} width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} fill="none">
        {DECOR_ART[item]}
      </svg>
      <LockIcon />
    </span>
  );
}

/** 잠긴 칸 귀퉁이의 자물쇠 */
const LockIcon = () => (
  <svg className={styles.lock} width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="6" width="9" height="6.5" />
    <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" />
  </svg>
);
