/** 쪽지 공유 링크의 쪽지 번호 자리. 언어 다음 n 다음 한 칸 */
const NOTE_PATH = /^(\/[^/]+\/n\/)[^/?#]+/;

/**
 * 경로의 쪽지 번호를 [id]로 접는다. 쪽지는 기분에 따라 골라지므로 번호가 공유한 사람의 기분을 짐작하게 할 수 있어 분석으로 보내지 않고,
 * 방문 통계에서도 링크마다 따로 쌓이지 않게 한다
 */
export const hideNoteId = (pathname: string): string => pathname.replace(NOTE_PATH, "$1[id]");
