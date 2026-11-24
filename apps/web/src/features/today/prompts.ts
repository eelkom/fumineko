import { messages } from "@nobinobi/i18n";

export type PromptId = keyof (typeof messages)["ko"]["prompts"];
/** 질문 목록은 문구 패키지가 정본이다. 한국어 키 순서를 따른다 */
export const PROMPT_IDS = Object.keys(messages.ko.prompts) as PromptId[];

/** 질문 count개를 무작위로 고른다. 직전에 보인 것은 되도록 빼서 "다른 질문 보기"가 새 질문을 보이게 한다 */
export function pickPrompts(random: () => number, count = 3, shown: readonly PromptId[] = []): PromptId[] {
  const fresh = PROMPT_IDS.filter((id) => !shown.includes(id));
  const pool = fresh.length >= count ? fresh : [...PROMPT_IDS];
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled.slice(0, count);
}

/**
 * 질문으로 한 줄을 시작한다. 이미 다른 질문(known)으로 시작했으면 그 머리를 새 질문으로 바꿔 질문이 쌓이지 않게 하고,
 * 길이 제한을 지킨다.
 */
export function applyPrompt(note: string, prompt: string, max: number, known: readonly string[] = []): string {
  const old = [prompt, ...known].find((p) => note.startsWith(`${p} · `));
  const body = old === undefined ? note : note.slice(old.length + 3);
  return `${prompt} · ${body}`.slice(0, max);
}
