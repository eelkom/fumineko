"use client";

import { newsEnabled, newsFor, newsWaiting, type NewsId } from "@fumineko/domain";
import { useMemo, useState } from "react";
import { markNewsOpened, NEWS_OPENED_KEY } from "@/entities/newsAlert/newsAlert";
import { recall } from "@/platform/deviceMemory";
import { useAppStore } from "@/store/AppStoreProvider";

/** 오늘 소식을 연 날. 이 기기에만 남긴다(소식은 날짜로 다시 고르므로 계정에 올릴 것이 없다). 앱의 소식 알림도 이 날을 본다 */
const OPENED_KEY = NEWS_OPENED_KEY;

/**
 * 우체통의 후미의 소식. 하루 한 통 와 있고, 열면 말풍선이 그날 소식이 되며 봉투는 그날 다시 오지 않는다.
 * 설정에서 껐으면 오지 않는다. 읽어도 마디나 기록은 바뀌지 않는다. open은 연 날을 이 기기에 남긴다(localStorage).
 * 오늘 화면은 저장소를 다 읽은 뒤에만 그려져(ReadyGate) 첫 값을 localStorage에서 읽어도 서버 그림과 어긋나지 않는다
 */
export function useNews(): { waiting: boolean; id: NewsId; shown: boolean; open: () => void } {
  const today = useAppStore((s) => s.today);
  const on = useAppStore((s) => newsEnabled(s.profiles));
  const [openedOn, setOpenedOn] = useState(() => recall(OPENED_KEY));
  // 이 화면에서 막 연 소식만 말풍선에 보인다. 새로 고치면 평소 말풍선으로 돌아간다
  const [shownOn, setShownOn] = useState<string | null>(null);
  const id = useMemo(() => newsFor(today), [today]);
  const open = () => {
    markNewsOpened(today);
    setOpenedOn(today);
    setShownOn(today);
  };
  return { waiting: on && newsWaiting(openedOn, today), id, shown: on && shownOn === today, open };
}
