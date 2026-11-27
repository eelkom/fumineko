import { useState } from "react";

/**
 * 누른 일을 하나씩 한다. 하는 동안 busy이고, 실패하면 error에 오류를 남긴다(화면이 문구를 고른다).
 * 성공하면 onDone을 부른다(창 닫기 등).
 */
export function useBusyAction(onDone?: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (fn: (() => Promise<void>) | null | undefined) => {
    if (!fn || busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      onDone?.();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
