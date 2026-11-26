/**
 * 저장소 입구. 화면 코드(스토어)는 이 묶음 대신 `./persistence`·`./types`를 직접 가져오고,
 * IndexedDB 저장소(`./indexedDb`, 기록 검증 zod 포함)는 첫 진입 JS 예산 때문에 동적 import로만 연다.
 */
export { DB_NAME, openIndexedDbRepository } from "./indexedDb";
export { createMemoryRepository } from "./memory";
export { requestPersistence, type Durability } from "./persistence";
export type { WebRepository } from "./types";
