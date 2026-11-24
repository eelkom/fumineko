import { useRef, useState, type FormEvent } from "react";
import { reportError } from "@/platform/reportError";

type Outcome = { ok: true } | { ok: false; reason: string };

/**
 * 기록 폼 제출의 공통 처리. 저장 중에는 다시 누를 수 없고, 저장하지 못하면 입력을 그대로 두고 알린다.
 * save가 돌려준 실패 중 failureReasons에 든 것은 저장 실패처럼 알리고, 나머지 결과는 끝난 것으로 본다.
 */
export function useEntrySubmit(save: () => Promise<Outcome>, onDone: () => void, failureReasons: readonly string[] = []) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  // 렌더를 기다리지 않고 바로 막는다. Enter를 빠르게 두 번 눌러도 한 번만 저장한다
  const inFlight = useRef(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setFailed(false);
    try {
      const result = await save();
      if (!result.ok && failureReasons.includes(result.reason)) {
        setFailed(true);
        return;
      }
      onDone();
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)));
      setFailed(true);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return { pending, failed, submit };
}
