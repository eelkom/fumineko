/**
 * 기기에서 카드를 그릴 때 쪽지 카드와 월간 카드가 함께 쓰는 도우미: 언어 글꼴 변수, 숨겨 그린 얼굴 SVG를 이미지로.
 */
/** 언어마다 카드를 그리는 글꼴. 값은 fonts.ts가 정한 CSS 변수에서 읽는다 */
export const FONT_VAR = { ko: "--font-noto-sans-kr", ja: "--font-noto-sans-jp", en: "--font-inter-tight" } as const;
export const fontVarOf = (locale: string): string => (locale in FONT_VAR ? FONT_VAR[locale as keyof typeof FONT_VAR] : FONT_VAR.ko);

/** 화면에 숨겨 그린 캐릭터 얼굴 SVG를 캔버스에 넣을 이미지로 */
export async function faceImage(box: HTMLDivElement | null): Promise<HTMLImageElement | undefined> {
  const svg = box?.querySelector("svg");
  if (!svg) return undefined;
  const markup = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}
