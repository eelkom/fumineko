"use client";

import { currentProfile, friendOfferDue } from "@fumineko/domain";
import { useEffect, useRef, useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useDangolStatus } from "@/entities/dangol/useDangolStatus";
import { useAppStore } from "@/store/AppStoreProvider";

/**
 * 첫 친구가 온 다음 날 후미 탭을 열면 결제 화면을 그날 문구로 한 번 연다. 단골이 아닌 것을 스토어에 확인한 뒤에 열고, 연 순간 보였다고 남긴다.
 * 한 화면에서 한 번만 연다. 보였다는 기록을 저장하지 못해도 닫은 뒤 다시 열지 않는다. 결제할 수 있는 앱에서만 그린다. 힘든 날에도 숨기지 않는다
 */
export function FriendDayOffer({ day }: { day: number }) {
  const due = useAppStore((s) => s.status === "ready" && friendOfferDue(currentProfile(s.profiles), day));
  const noteShown = useAppStore((s) => s.noteFriendOffer);
  const { status } = useDangolStatus();
  const [open, setOpen] = useState(false);
  const opened = useRef(false);
  const free = status !== null && !status.active;

  useEffect(() => {
    if (!due || !free || opened.current) return;
    opened.current = true;
    setOpen(true);
    void noteShown();
  }, [due, free, noteShown]);

  return open ? <DangolDoor intro="friendDay" onClose={() => setOpen(false)} /> : null;
}
