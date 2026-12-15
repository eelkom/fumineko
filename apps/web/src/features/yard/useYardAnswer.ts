"use client";

import { newsEnabled, noteFor, notesEnabled, yardAnswer, type Entry, type LocalDate } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { replyOpened } from "@/entities/day/replyOpened";
import { useAppStore } from "@/store/AppStoreProvider";

/**
 * 누른 후미가 할 대답 한 줄. 이 기기에서 펴 본 오늘 답장이나 그날 소식이고, 할 말이 없으면 빈 글이다.
 * 답장은 오늘 화면과 같은 조건(1년 뒤 약속 없이)으로 고른다. 소식을 말해도 우체통의 봉투는 연 것으로 치지 않는다
 */
export function useYardAnswer(today: LocalDate, todayEntry: Entry | undefined): string {
  const tNote = useTranslations("note.items");
  const tNews = useTranslations("news.items");
  const entries = useAppStore((s) => s.entries);
  const notesOn = useAppStore((s) => notesEnabled(s.profiles));
  const newsOn = useAppStore((s) => newsEnabled(s.profiles));
  // 답장은 오늘 탭에서만 펴므로 마당을 다시 열 때마다 읽으면 된다
  const opened = notesOn && todayEntry !== undefined && replyOpened(todayEntry.id);
  const openedReply = useMemo(() => (opened ? noteFor(entries, today, { promise: false }) : null), [opened, entries, today]);
  const answer = yardAnswer(today, { openedReply, newsOn });
  if (!answer) return "";
  return answer.key === "reply" ? tNote(answer.noteId) : tNews(answer.newsId);
}
