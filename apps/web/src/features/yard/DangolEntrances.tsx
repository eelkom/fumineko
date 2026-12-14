"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { Pet } from "@/entities/pet/Pet";
import { DECOR_ART, DECOR_ITEMS, DECOR_PLACE, FUMI_HEIGHT, type DecorItem } from "@/entities/pet/decorArt";
import styles from "./Dangol.module.css";

/**
 * 무료 마당 맨 아래의 단골 입구. 잠긴 꾸미기 칸(흐린 첫 벌 다섯 가지와 잠금 딱지, 제목 옆 이모티콘)과 "후미네 마당이 북적여요" 카드다.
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

/** 잠긴 꾸미기 칸 그림. 짧은 후미 위에 소품을 얹고 귀퉁이에 잠금 딱지를 둔다. 썸네일의 후미는 Figma처럼 좋아 기분 색과 웃는 얼굴이다 */
function DecorThumb({ item }: { item: DecorItem }) {
  const { fumi, item: box } = DECOR_PLACE[item];
  return (
    <span className={styles.thumb} aria-hidden="true">
      <span className={styles.thumbFumi} style={{ left: fumi.x, top: fumi.y, height: FUMI_HEIGHT }}>
        <Pet links={[]} moodColor="var(--color-mood-4)" expression="good" />
      </span>
      <svg className={styles.thumbItem} style={{ left: box.x, top: box.y }} width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} fill="none">
        {DECOR_ART[item]}
      </svg>
      <LockIcon />
    </span>
  );
}

/** 잠긴 칸 귀퉁이의 잠금 딱지(Figma 252:10116의 갈색 딱지와 흰 자물쇠). 62 칸에 글자까지 넣으면 칸을 덮어 자물쇠만 둔다 */
const LockIcon = () => (
  <span className={styles.lock} data-lock="">
    {/* 위는 고리(6×8 타원 윤곽의 윗절반), 아래는 몸통(8×6) */}
    <svg width="8" height="10" viewBox="0 0 8 10" fill="none" overflow="visible">
      <ellipse cx="4" cy="4" rx="3" ry="4" stroke="currentColor" strokeWidth="1.3" />
      <rect y="4" width="8" height="6" fill="currentColor" />
    </svg>
  </span>
);
