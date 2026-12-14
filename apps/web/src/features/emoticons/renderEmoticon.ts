import { svgImage } from "@/entities/share/cardCanvas";
import { CAPTION, CUT_SIZE, fitCaptionSize } from "./EmoticonCut";

/** 저장하는 그림 한 변. 컷(360)을 두 배로 그린다 */
export const EMOTICON_PNG_SIZE = 720;

/**
 * 화면에 그린 컷 하나를 720x720 PNG로. 종이 바탕을 칠하고, 컷 글은 화면과 같은 손글씨로 쓰고(폭을 넘으면 줄인다),
 * 그림 SVG는 이미지로 옮겨 덮는다. 캔버스를 쓸 수 없거나 그림을 옮기지 못하면 null
 */
export async function renderEmoticon(cut: HTMLElement): Promise<Blob | null> {
  const caption = cut.querySelector<HTMLElement>("[data-part=caption]");
  const art = cut.querySelector<SVGSVGElement>("svg[data-part=art]");
  const canvas = document.createElement("canvas");
  canvas.width = EMOTICON_PNG_SIZE;
  canvas.height = EMOTICON_PNG_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx || !caption || !art) return null;
  const scale = EMOTICON_PNG_SIZE / CUT_SIZE;
  ctx.scale(scale, scale);
  const root = getComputedStyle(document.documentElement);
  ctx.fillStyle = root.getPropertyValue("--color-bg").trim() || "#FCFAF6";
  ctx.fillRect(0, 0, CUT_SIZE, CUT_SIZE);

  const text = caption.textContent ?? "";
  const style = getComputedStyle(caption);
  const fontOf = (size: number) => `${style.fontWeight} ${size}px ${style.fontFamily}`;
  await document.fonts?.load(fontOf(CAPTION.fontSize), text).catch(() => undefined);
  ctx.font = fontOf(CAPTION.fontSize);
  ctx.font = fontOf(fitCaptionSize(ctx.measureText(text).width));
  ctx.fillStyle = style.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, CUT_SIZE / 2, CAPTION.top + CAPTION.lineHeight / 2);

  const image = await svgImage(art);
  if (!image) return null;
  ctx.drawImage(image, 0, 0, CUT_SIZE, CUT_SIZE);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
