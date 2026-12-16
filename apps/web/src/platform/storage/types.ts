import type { Repository } from "@fumineko/domain";
import type { DeviceOwner, SyncState } from "./syncState";

/** 웹 저장소. 다른 탭이 쓴 것을 알려 주는 구독과 닫기가 더 있다 */
export interface WebRepository extends Repository {
  /** 다른 탭이 레코드를 쓰면 부른다. 자기 탭이 쓴 것은 알리지 않는다 */
  subscribe(onExternalChange: () => void): () => void;
  /** fn을 다른 쓰기와 겹치지 않게 하나씩 실행한다. 판정과 쓰기 사이에 다른 탭이 끼어들지 못한다 */
  exclusive<T>(fn: () => Promise<T>): Promise<T>;
  /** 스키마 검사를 통과하지 못해 getAll이 빼고 주는 레코드가 있는가 */
  hasUnreadable(): Promise<boolean>;
  /** 이 기기의 동기화 상태. 레코드와 달리 다른 탭에 알리지 않는다. get은 깨진 상태를 없는 것으로 주고, owner는 깨졌어도 주인이 있다고 알린다 */
  syncState: { get(): Promise<SyncState | undefined>; owner(): Promise<DeviceOwner | undefined>; put(state: SyncState): Promise<void>; clear(): Promise<void> };
  /** 기기의 모든 레코드와 동기화 상태를 지운다. 계정을 지운 뒤 기기 기록을 남기지 않기로 했을 때와 다른 계정의 기록으로 바꿀 때 쓴다 */
  clearAll(): Promise<void>;
  close(): void;
}
