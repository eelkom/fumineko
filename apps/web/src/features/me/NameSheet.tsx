"use client";

import { useTranslations } from "next-intl";
import { NamePrompt } from "@/entities/pet/NamePrompt";
import type { RefObject } from "react";
import { Sheet } from "@/shared/ui/Sheet";

/** 후미 탭 소개의 "이름 지어 주기"로 여는 시트. 편지 시트의 서명 자리와 같은 이름 칸이고, 정하거나 건너뛰면 소개가 시트를 닫는다 */
export function NameSheet({ onClose, fallbackFocus }: { onClose: () => void; fallbackFocus: RefObject<HTMLElement | null> }) {
  const t = useTranslations();
  return (
    <Sheet title={t("me.nameIt")} closeLabel={t("app.close")} onClose={onClose} fallbackFocus={fallbackFocus}>
      <NamePrompt />
    </Sheet>
  );
}
