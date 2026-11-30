import type { DomainDeps } from "@fumineko/domain";

let n = 0;
/** 시각을 고정하고 id를 차례로 만드는 도메인 의존성. 여러 기능의 테스트가 함께 쓴다 */
export const clockAt = (d: Date): DomainDeps => ({ now: () => d, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
