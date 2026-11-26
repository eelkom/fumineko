import type { DomainDeps } from "@fumineko/domain";

/** 실제 시계와 난수, id. 테스트는 고정 값을 넣는다 */
export const browserDeps: DomainDeps = {
  now: () => new Date(),
  random: Math.random,
  uuid: () => crypto.randomUUID(),
};
