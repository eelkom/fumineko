import type { DomainDeps, Entry, Mood, Segment } from "../src";

/** 시계·난수·id를 고정한 deps. 시계는 setNow로 옮긴다. */
export function fixedDeps(start: Date, randoms: number[] = [0.5]) {
  let now = start;
  let n = 0;
  let r = 0;
  const deps: DomainDeps = {
    now: () => now,
    random: () => randoms[r++ % randoms.length] ?? 0.5,
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  };
  return { deps, setNow: (d: Date) => (now = d) };
}

let seq = 0;
const meta = () => {
  const id = `10000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
  return { id, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
};

export const entry = (localDate: string, mood: Mood = 3, extra: Partial<Entry> = {}): Entry => ({
  ...meta(),
  localDate,
  mood,
  ...extra,
});

export const segment = (earnedLocalDate: string, extra: Partial<Segment> = {}): Segment => ({
  ...meta(),
  source: "daily_entry",
  patternId: "stripe",
  rarity: "common",
  earnedLocalDate,
  ...extra,
});
