import type { Repository } from "@nobinobi/domain";

/** 웹 저장소. 다른 탭이 쓴 것을 알려 주는 구독과 닫기가 더 있다 */
export interface WebRepository extends Repository {
  /** 다른 탭이 레코드를 쓰면 부른다. 자기 탭이 쓴 것은 알리지 않는다 */
  subscribe(onExternalChange: () => void): () => void;
  /** fn을 다른 쓰기와 겹치지 않게 하나씩 실행한다. 판정과 쓰기 사이에 다른 탭이 끼어들지 못한다 */
  exclusive<T>(fn: () => Promise<T>): Promise<T>;
  close(): void;
}
