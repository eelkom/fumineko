"use client";

import { currentProfile, unseenGift, type LocalDate, type SeasonGift as SeasonGiftType } from "@fumineko/domain";
import { useEffect, useRef, useState } from "react";
import { lazyPart } from "@/platform/lazyPart";
import { useAppStore } from "@/store/AppStoreProvider";

/** 선물은 계절에 한 번 오므로 마당 첫 번들에 넣지 않고 올 때 불러온다 */
const GiftSheet = lazyPart(() => import("./GiftSheet").then((m) => m.GiftSheet));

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
