"use client";

import { type ShareRatio } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import styles from "./ShareFrame.module.css";

export { styles as shareStyles };

const RATIOS = ["story", "feed"] as const satisfies readonly ShareRatio[];

/**
 * 공유 창 둘(답장 엽서, 이달 카드)이 함께 쓰는 한 틀의 몸: 미리보기, 비율 세그먼트, 넣을 것 스위치, 안내 한 줄,
 * 그리고 스크롤해도 아래에 붙는 버튼 줄. 제목과 X는 감싸는 시트가 둔다. 버튼은 shareStyles.primary·secondary를 쓴다.
 */
export function ShareFrame({
  preview,
  ratio,
  onRatio,
  switches,
  notes,
  actions,
  children,
}: {
  preview: ReactNode;
  ratio: ShareRatio;
  onRatio: (ratio: ShareRatio) => void;
  switches: readonly { label: string; on: boolean; onToggle: () => void }[];
  /** 스위치 아래 안내와 알림 줄 */
  notes: ReactNode;
  actions: ReactNode;
  /** 화면에 보이지 않는 그리기 재료 같은 것 */
  children?: ReactNode;
}) {
  const t = useTranslations("share");
  const groupId = useId();
  return (
    <div className={styles.frame}>
      <div className={styles.previewBox}>{preview}</div>
      <div role="radiogroup" aria-label={t("ratio")} className={styles.segment}>
        {RATIOS.map((r) => (
          <label key={r} className={styles.segmentItem}>
            <input type="radio" name={`${groupId}-ratio`} checked={ratio === r} onChange={() => onRatio(r)} />
            <span>{t(r)}</span>
          </label>
        ))}
      </div>
      {switches.map((s) => (
        <button key={s.label} type="button" role="switch" aria-checked={s.on} className={styles.switchRow} onClick={s.onToggle}>
          {s.label}
          <i aria-hidden="true" />
        </button>
      ))}
      {notes}
      {children}
      <div className={styles.actions}>{actions}</div>
    </div>
  );
}

/** 손가락으로 쓰는 기기인가. 사진에 저장하는 길이 공유 시트에만 있는 기기(휴대폰)다 */
const touchDevice = () => typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

/** blob을 파일 이름으로 바로 내려받는다 */
function download(url: string, fileName: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
}

/**
 * 공유 창의 주 버튼 이미지 저장. 휴대폰처럼 파일 공유가 되는 터치 기기에서는 공유 시트를 열어 사진에 저장하게 하고,
 * 그 밖의 기기(데스크톱)는 내려받는다. 공유 시트를 닫은 것은 실패가 아니고, 공유 시트가 열리지 못하면 바로 내려받는다.
 * 어떻게 저장했는지(공유 시트 file, 내려받기 save)를 onSaved로 알린다.
 */
export function ShareSaveButton({ card, fileName, onSaved }: { card: { url: string; blob: Blob } | null; fileName: string; onSaved?: (how: "file" | "save") => void }) {
  const t = useTranslations("share");
  if (!card) return null;
  const file = new File([card.blob], fileName, { type: "image/png" });
  const viaShareSheet = touchDevice() && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  if (!viaShareSheet)
    return (
      <a className={styles.primary} href={card.url} download={fileName} onClick={() => onSaved?.("save")}>
        {t("save")}
      </a>
    );
  const saveOrShare = async () => {
    try {
      await navigator.share({ files: [file] });
      onSaved?.("file");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      download(card.url, fileName);
      onSaved?.("save");
    }
  };
  return (
    <button type="button" className={styles.primary} onClick={saveOrShare}>
      {t("save")}
    </button>
  );
}
