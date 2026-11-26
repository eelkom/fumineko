"use client";

import { lengthCm } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { latestMoodColor, petLinks } from "@/features/pet/links";
import { Pet } from "@/features/pet/Pet";
import { useCharacter } from "@/features/pet/useCharacter";
import { reportError } from "@/platform/reportError";
import { TopBar } from "@/shared/TopBar";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "@/shared/formatLength";
import styles from "./Welcome.module.css";

/**
 * 처음 온 사람에게 보이는 환영 한 장. 선물로 받은 마디와 캐릭터를 보이고, 넘기면 바로 오늘 화면이다.
 * 계정 가입이나 이름 묻기 없이 넘긴다. 이름은 첫 쪽지를 편 뒤에 정한다.
 */
export function WelcomeCard() {
  const t = useTranslations();
  const locale = useLocale();
  const segments = useAppStore((s) => s.segments);
  const entries = useAppStore((s) => s.entries);
  const completeWelcome = useAppStore((s) => s.completeWelcome);
  const character = useCharacter();
  const links = useMemo(() => petLinks(segments, entries), [segments, entries]);
  const moodColor = useMemo(() => latestMoodColor(segments, entries), [segments, entries]);
  const [busy, setBusy] = useState(false);
  const start = () => {
    if (busy) return;
    setBusy(true);
    completeWelcome()
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setBusy(false));
  };
  return (
    <div className={styles.welcome}>
      <TopBar title={t("onboard.title")} />
      <div className={styles.stage}>
        <Pet links={links} character={character} moodColor={moodColor} />
      </div>
      <p className={styles.gift}>{t("onboard.gift", { length: formatLength(lengthCm(segments), locale) })}</p>
      <button type="button" className={styles.start} onClick={start} aria-disabled={busy || undefined}>
        {t("onboard.start")}
      </button>
    </div>
  );
}
