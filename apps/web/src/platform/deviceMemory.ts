/**
 * 이 기기에만 남기는 작은 기억(localStorage). 백업, 동기화, 오류 보고로 보내지 않고, 분석에는 처음 들어온 채널만 목록 값으로 다시 확인해 싣는다.
 * 힘든 날 안내를 이미 보였는지처럼, 프로필에 두면 나중에 다른 기기로 넘어갈 수 있는 민감한 사실을 여기 둔다.
 * 사이트 데이터가 막혀 있으면 기억하지 못할 뿐 화면은 그대로 돈다.
 */
const PREFIX = "app-device:";

/** 기억 하나가 localStorage에 놓이는 실제 키. 웹 앱 밖에서 같은 기억을 읽어야 할 때(앱 묶음의 첫 파일) 쓴다 */
export const deviceMemoryKey = (key: string): string => PREFIX + key;

export function recall(key: string): string | null {
  try {
    return localStorage.getItem(deviceMemoryKey(key));
  } catch {
    return null;
  }
}

export function forget(key: string): void {
  try {
    localStorage.removeItem(deviceMemoryKey(key));
  } catch {
    // 막혀 있으면 남은 기억도 읽지 못한다
  }
}

export function remember(key: string, value: string): void {
  try {
    localStorage.setItem(deviceMemoryKey(key), value);
  } catch {
    // 기억하지 못하면 다음에 한 번 더 보일 뿐이다
  }
}
