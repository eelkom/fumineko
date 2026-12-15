import { recall, remember } from "@/platform/deviceMemory";

/** 답장을 연 봉투를 적어 두는 기기 기억 키 */
const replyKey = (entryId: string) => `reply-opened:${entryId}`;

/** 이 탭에서 연 봉투. 기기 기억이 막힌 브라우저에서도 탭 안에서는 연 것으로 남는다 */
const openedHere = new Set<string>();

/** 그 봉투의 답장을 이 기기에서 펴 봤는가 */
export const replyOpened = (entryId: string): boolean => openedHere.has(entryId) || recall(replyKey(entryId)) !== null;

/** 그 봉투의 답장을 펴 봤다고 이 기기에 남긴다 */
export function markReplyOpened(entryId: string): void {
  openedHere.add(entryId);
  remember(replyKey(entryId), "1");
}
