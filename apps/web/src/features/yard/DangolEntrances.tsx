"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { Pet } from "@/entities/pet/Pet";
import { DECOR_ART, DECOR_ITEMS, DECOR_PLACE, FUMI_HEIGHT, type DecorItem } from "@/entities/pet/decorArt";
import { appPath, DECORATE_NECK_HASH } from "@/shared/lib/appPaths";
import styles from "./Dangol.module.css";

/**
 * 후미 탭 맨 아래의 꾸미기 줄과 단골 입구. 꾸미기 칸은 꾸미기 화면으로 가고(목도리는 목 탭), 무료면 칸이 잠긴 채 보여 잠긴 꾸미기 화면이 열린다.
 * 제목 옆 이모티콘은 단골이면 이모티콘 화면으로 가고, 무료면 잠긴 채 단골 창을 연다. 무료에는 "후미네 마당이 북적여요" 카드도 있어 단골 창을 연다. 결제할 수 있는 앱은 결제 화면, 결제가 없는 웹은 "단골은 앱에서 열려요" 시트다
 */
export function DangolEntrances({ regular }: { regular: boolean }) {
  const t = useTranslations("yard");
  const locale = useLocale();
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
          {regular ? (
            <Link href={appPath(locale, "/app/me/emoticons")} className={styles.emoticon} data-press>
              {t("decorate.emoticon")}
            </Link>
          ) : (
            <button type="button" className={styles.emoticon} onClick={show} aria-label={`${t("decorate.emoticon")} ${t("decorate.locked")}`} data-press>
              {t("decorate.emoticon")}
            </button>
          )}
        </div>
        <ul className={styles.items}>
          {DECOR_ITEMS.map((item) => (
            <li key={item}>
              <Link
                href={`${appPath(locale, "/app/me/decorate")}${item === "scarf" ? DECORATE_NECK_HASH : ""}`}
                className={styles.item}
                aria-label={regular ? t(`decorate.items.${item}`) : `${t(`decorate.items.${item}`)} ${t("decorate.locked")}`}
                data-press
              >
                <DecorThumb item={item} locked={!regular} />
                <span className={styles.itemName} aria-hidden="true">
                  {t(`decorate.items.${item}`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {!regular && (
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
      )}

      {open && <DangolDoor onClose={() => setOpen(false)} />}
    </>
  );
}

/** 꾸미기 칸 그림. 짧은 후미 위에 소품을 얹고, 잠겼으면 흐리게 두고 귀퉁이에 잠금 딱지를 둔다. 썸네일의 후미는 Figma처럼 좋아 기분 색과 웃는 얼굴이다 */
function DecorThumb({ item, locked }: { item: DecorItem; locked: boolean }) {
  const { fumi, item: box } = DECOR_PLACE[item];
  return (
    <span className={styles.thumb} aria-hidden="true" data-locked={locked ? "" : undefined}>
      <span className={styles.thumbFumi} style={{ left: fumi.x, top: fumi.y, height: FUMI_HEIGHT }}>
        <Pet links={[]} moodColor="var(--color-mood-4)" expression="good" />
      </span>
      <svg className={styles.thumbItem} style={{ left: box.x, top: box.y }} width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} fill="none">
        {DECOR_ART[item]}
      </svg>
      {locked && <LockIcon />}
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
