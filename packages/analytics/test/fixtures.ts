import type { Entry, Mood, Segment } from "@fumineko/domain";

let seq = 0;
const meta = () => {
  const id = `20000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
  return { id, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
};

export const entry = (localDate: string, extra: Partial<Entry> = {}, mood: Mood = 3): Entry => ({ ...meta(), localDate, mood, ...extra });

export const segment = (earnedLocalDate: string, extra: Partial<Segment> = {}): Segment => ({
  ...meta(),
  source: "daily_entry",
  patternId: "stripe",
  rarity: "common",
  earnedLocalDate,
  ...extra,
});
