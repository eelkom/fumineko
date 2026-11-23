export type Durability = "persisted" | "best-effort" | "unknown";

/**
 * 브라우저가 저장 공간이 모자랄 때 기록을 지우지 않도록 영구 저장을 요청한다.
 * 거부되면 "best-effort"이고, 화면은 그 위험과 로그인·내보내기 길을 알린다.
 */
export async function requestPersistence(): Promise<Durability> {
  try {
    const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
    if (!storage?.persist) return "unknown";
    if (await storage.persisted()) return "persisted";
    return (await storage.persist()) ? "persisted" : "best-effort";
  } catch {
    return "unknown";
  }
}
