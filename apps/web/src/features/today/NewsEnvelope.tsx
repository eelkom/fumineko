"use client";

import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { ALLEY_GROUND_INSET } from "@/entities/pet/Alley";
import { LINE, MAIL_SLOT, POSTBOX } from "@/entities/pet/alleyArt";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import styles from "./Today.module.css";

/**
 * 오늘 무대 우체통에 와 있는 후미의 소식. 흰 봉투가 투입구에 비스듬히 꽂혀 있다.
 * 그림은 골목 우체통 좌표(위끝 0, 왼끝 VIEW_X)로 그리고 투입구를 한 번 더 덮어 봉투 아래쪽이 안으로 들어간 것처럼 보인다.
 * 누르는 칸 가운데를 이 그림 가운데에 두고, 자리는 골목 우체통 자리에서 끌어온다(.news가 --news-x, --news-y를 쓴다).
 * 누르면 onOpen(말풍선이 소식이 되고 그날 다시 오지 않는다)
 */
const SIZE = 44;
const VIEW_X = -3.5;
/** 그림 가운데가 무대 오른쪽 끝과 아래 끝에서 떨어진 거리. 우체통은 받침 아래 끝이 땅 선(가운데) 아래 끝에 닿는다 */
const PLACE = {
  "--news-x": `${POSTBOX.right - (VIEW_X + SIZE / 2)}px`,
  "--news-y": `${ALLEY_GROUND_INSET - LINE / 2 + POSTBOX.height - SIZE / 2}px`,
} as CSSProperties;

export function NewsEnvelope({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("news");
  const leadName = useCharacterName();
  return (
    <button type="button" className={styles.news} style={PLACE} aria-label={t("envelope", { name: leadName })} onClick={onOpen}>
      <svg width={SIZE} height={SIZE} viewBox={`${VIEW_X} 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <g data-news="envelope" stroke="var(--color-brown)" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M13.43 17.5L24.37 18.65C24.86 18.71 25.22 19.15 25.17 19.64L24.54 25.61C24.49 26.1 24.05 26.46 23.55 26.41L12.61 25.26C12.12 25.21 11.76 24.77 11.81 24.27L12.44 18.31C12.49 17.81 12.93 17.45 13.43 17.5Z"
            fill="var(--color-stage)"
            strokeWidth="1.2"
          />
          <path d="M12.3 17.35L18.79 22.56L26.22 18.81" fill="none" strokeWidth="1" />
        </g>
        <rect {...MAIL_SLOT} rx={MAIL_SLOT.height / 2} fill="var(--color-brown)" />
      </svg>
    </button>
  );
}
