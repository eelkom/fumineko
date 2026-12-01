"use client";

import { daysTogether, firstMetOn, lengthCm, localDateToDate, shouldAskName } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useRef, useState } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { formatLength } from "@/shared/lib/formatLength";
import { useAppStore } from "@/store/AppStoreProvider";
import { NameSheet } from "./NameSheet";
import styles from "./Me.module.css";

/**
 * 후미 탭 소개. 후미 얼굴과 이름, 이름을 아직 정하거나 건너뛰지 않았으면 "이름 지어 주기",
 * 그 아래 세 칸(함께한 날, 처음 만난 날, 지금 허리). 함께한 날은 봉투를 보낸 날 수라 쌓이기만 한다.
 * 연속 일수와 가장 길었던 일수는 보이지 않는다.
 */
export function ProfileHeader() {
  const t = useTranslations("me");
  const locale = useLocale();
  const name = useCharacterName();
  const nameId = useId();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const canNameIt = useAppStore((s) => shouldAskName(s.profiles));
  const nameHeading = useRef<HTMLHeadingElement>(null);
  const [naming, setNaming] = useState(false);
  const days = useMemo(() => daysTogether(entries), [entries]);
  const firstMet = useMemo(() => firstMetOn(segments), [segments]);
  const length = useMemo(() => formatLength(lengthCm(segments), locale), [segments, locale]);
  const met = firstMet ? localDateToDate(firstMet) : null;
  return (
    <section className={styles.intro} aria-labelledby={nameId}>
      <div className={styles.profile}>
        <CharacterFace character={LEAD} size={64} />
        <div className={styles.profileText}>
          {/* 이름을 정해 시트가 닫히면 초점이 이 이름으로 온다 */}
          <h2 id={nameId} ref={nameHeading} tabIndex={-1} className={styles.profileName}>
            {name}
          </h2>
          {canNameIt && (
            <button type="button" className={styles.nameButton} aria-haspopup="dialog" onClick={() => setNaming(true)}>
              {t("nameIt")}
            </button>
          )}
        </div>
      </div>
      <dl className={styles.facts}>
        <div>
          <dt>{t("togetherLabel")}</dt>
          <dd>{t("daysValue", { n: days })}</dd>
        </div>
        {met && (
          <div>
            <dt>{t("firstMetLabel")}</dt>
            <dd>{t("firstMetValue", { month: met.getMonth() + 1, day: met.getDate() })}</dd>
          </div>
        )}
        <div>
          <dt>{t("lengthLabel")}</dt>
          <dd>{length}</dd>
        </div>
      </dl>
      {/* 정하거나 건너뛰면 이름 칸이 끝나 시트도 닫힌다 */}
      {naming && canNameIt && <NameSheet onClose={() => setNaming(false)} fallbackFocus={nameHeading} />}
    </section>
  );
}
