/** 손가락으로 쓰는 기기인가. 사진에 저장하는 길이 공유 시트에만 있는 기기(휴대폰)다 */
export const touchDevice = () => typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

/** blob을 파일 이름으로 바로 내려받는다 */
export function download(url: string, fileName: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
}

/**
 * 만든 그림 한 장을 기기로 보낸다. save는 사진에 저장으로, 파일 공유가 되는 터치 기기면 공유 시트(사진에 저장 칸이 있다)를 열고 그 밖에는 내려받는다.
 * send는 메시지로 보내기로, 파일 공유가 되면 어느 기기든 공유 시트를 열고 안 되면 내려받는다.
 * 공유 시트를 닫은 것은 실패가 아니고, 시트가 열리지 못하면 바로 내려받는다
 */
export async function deliverImage(card: { url: string; blob: Blob }, fileName: string, how: "save" | "send"): Promise<void> {
  const file = new File([card.blob], fileName, { type: "image/png" });
  const canShareFile = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  if (!canShareFile || (how === "save" && !touchDevice())) {
    download(card.url, fileName);
    return;
  }
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    download(card.url, fileName);
  }
}
