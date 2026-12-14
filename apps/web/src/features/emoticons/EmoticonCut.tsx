"use client";

import { forwardRef, useLayoutEffect, useRef, type ComponentType } from "react";
import { Pet } from "@/entities/pet/Pet";
import type { CutProp, EmoticonCut as Cut, FumiPlace } from "./cuts";
import styles from "./Emoticons.module.css";

/** 컷 한 변. 화면 격자는 이 컷을 줄여 보이고, 저장하는 그림은 두 배로 그린다 */
export const CUT_SIZE = 360;
/** 컷 글 줄: 위끝, 줄 높이, 글자 크기, 들어가는 폭(컷 좌표). 화면과 저장하는 그림이 같은 값을 쓴다 */
export const CAPTION = { top: 34, lineHeight: 58, fontSize: 46, width: 320 } as const;
const CAPTION_STYLE = { top: CAPTION.top, lineHeight: `${CAPTION.lineHeight}px`, fontSize: CAPTION.fontSize };
/** 재어 본 글 폭이 컷 글 폭을 넘으면(긴 번역) 넘친 만큼 줄인 글자 크기 */
export const fitCaptionSize = (measured: number, size: number = CAPTION.fontSize) => (measured > CAPTION.width ? (size * CAPTION.width) / measured : size);

/** 컷 옆 친구와 소품 그림. 이모티콘 화면이 따로 불러와 넘기고, 받기 전에는 소품 없이 그린다 */
export type CutPropArtType = ComponentType<{ prop: CutProp }>;

/** 짧은 후미 그림 틀(156x130) 안에서 실제로 그려지는 몸의 왼쪽 끝, 폭, 아래 끝(꼬리 끝에서 수염 끝까지) */
const FUMI_BOX = { x: 3.2, width: 138.8, bottom: 112 } as const;
/**
 * 컷 안의 후미 자리: Figma 후미 틀의 왼쪽 끝과 폭. 틀 아래 끝은 모두 326이다.
 * 틀(270x149.3)은 그림 둘레에 빈 곳이 있어, 몸은 틀 왼쪽에서 14, 아래에서 20 들어와 폭 251로 그려진다(틀 폭에 비례)
 */
const PLACES: Record<FumiPlace, { x: number; width: number }> = {
  full: { x: 45, width: 270 },
  small: { x: 112, width: 230 },
  right: { x: 80, width: 270 },
};
const FRAME_BOTTOM = 326;
const DRAWN = { left: 14, width: 251, gap: 20, of: 270 } as const;

/** 틀 위치와 배율. 그림 틀 안 몸 상자를 컷 안 몸 상자에 맞춘다 */
function fumiTransform(place: FumiPlace): string {
  const { x, width } = PLACES[place];
  const r = width / DRAWN.of;
  const k = (DRAWN.width * r) / FUMI_BOX.width;
  const left = x + DRAWN.left * r;
  const bottom = FRAME_BOTTOM - DRAWN.gap * r;
  return `translate(${round(left - FUMI_BOX.x * k)} ${round(bottom - FUMI_BOX.bottom * k)}) scale(${round(k)})`;
}
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * 이모티콘 한 컷(Figma 252:20344의 360 컷). 크림 바탕 위쪽에 손글씨 컷 글, 아래에 짧은 후미와 친구나 소품이 있다.
 * 그림은 SVG 한 장(data-part="art")이라 저장할 때 그대로 이미지로 옮기고, 글은 같은 글꼴로 캔버스에 쓴다
 */
export const EmoticonCut = forwardRef<HTMLDivElement, { cut: Cut; caption: string; PropArt: CutPropArtType | null }>(function EmoticonCut({ cut, caption, PropArt }, ref) {
  const captionRef = useRef<HTMLSpanElement>(null);
  useFitCaption(captionRef, caption);
  return (
    <div ref={ref} className={styles.cut} data-cut={cut.key}>
      <span ref={captionRef} className={styles.caption} style={CAPTION_STYLE} data-part="caption">
        {caption}
      </span>
      <svg className={styles.art} width={CUT_SIZE} height={CUT_SIZE} viewBox={`0 0 ${CUT_SIZE} ${CUT_SIZE}`} aria-hidden="true" data-part="art">
        <g transform={fumiTransform(cut.place)}>
          <Pet links={[]} moodColor="var(--color-mood-4)" expression={cut.expression} />
        </g>
        {cut.prop && PropArt && <PropArt prop={cut.prop} />}
      </svg>
    </div>
  );
});

/** 컷 글이 컷 글 폭을 넘으면 넘친 만큼 글자를 줄인다. 손글씨 글꼴을 받은 뒤 다시 잰다 */
function useFitCaption(ref: React.RefObject<HTMLSpanElement | null>, caption: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    const fit = () => {
      if (!live) return;
      el.style.fontSize = `${CAPTION.fontSize}px`;
      el.style.fontSize = `${fitCaptionSize(el.scrollWidth)}px`;
    };
    fit();
    void document.fonts?.ready.then(fit);
    return () => {
      live = false;
    };
  }, [ref, caption]);
}
