/**
 * 기기에서 카드를 그릴 때 쪽지 카드와 월간 카드가 함께 쓰는 도우미: 언어 글꼴 변수, 숨겨 그린 얼굴 SVG를 이미지로.
 */
/** 언어마다 카드를 그리는 글꼴. 값은 fonts.ts가 정한 CSS 변수에서 읽는다 */
export const FONT_VAR = { ko: "--font-noto-sans-kr", ja: "--font-noto-sans-jp", en: "--font-inter-tight" } as const;
export const fontVarOf = (locale: string): string => (locale in FONT_VAR ? FONT_VAR[locale as keyof typeof FONT_VAR] : FONT_VAR.ko);

/** 후미의 말(답장, 서명)을 그리는 손글씨. 한국어와 영어는 개구, 일본어는 클레 원 */
export const HAND_VAR = { ko: "--font-gaegu", ja: "--font-klee-one", en: "--font-gaegu" } as const;
export const handVarOf = (locale: string): string => (locale in HAND_VAR ? HAND_VAR[locale as keyof typeof HAND_VAR] : HAND_VAR.ko);

/** 기분을 끈 엽서는 마디 우표와 봉인의 색(기분 색, 집중 색, 선물 우표색)을 종이색으로 바꾼다. 켰으면 아무것도 바꾸지 않는다 */
export function paperRecolor(withMood: boolean, paper: string): (name: string) => string | undefined {
  const isMoodColor = (name: string) => name.startsWith("--color-mood-") || name === "--color-focus" || name === "--color-gift";
  return (name) => (!withMood && isMoodColor(name) ? paper : undefined);
}

/**
 * 화면에 숨겨 그린 SVG를 캔버스에 넣을 이미지로. 이미지 안에서는 CSS(모듈 클래스, 변수)가 따라가지 않아,
 * 화면에서 숨겨 둔 부분(투명도 0, display none)은 사본에서 지우고, 색 변수(var(--…))는 지금 값으로 바꿔 넣는다.
 * recolor가 값을 주면 그 변수는 그 값으로 바꾼다(기분을 끈 엽서의 마디처럼)
 */
export async function svgImage(svg: SVGSVGElement | null | undefined, recolor?: (name: string) => string | undefined): Promise<HTMLImageElement | undefined> {
  if (!svg) return undefined;
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const shown = [svg, ...svg.querySelectorAll("*")];
  const copied = [copy, ...copy.querySelectorAll("*")];
  shown.forEach((el, i) => {
    const style = getComputedStyle(el);
    if (i > 0 && (style.opacity === "0" || style.display === "none")) copied[i]?.remove();
  });
  copy.setAttribute("overflow", "visible");
  const root = getComputedStyle(document.documentElement);
  const markup = new XMLSerializer()
    .serializeToString(copy)
    .replace(/var\((--[\w-]+)\)/g, (_, name: string) => recolor?.(name) ?? (root.getPropertyValue(name).trim() || "transparent"));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}

/** 화면에 숨겨 그린 캐릭터 얼굴 SVG를 캔버스에 넣을 이미지로 */
export const faceImage = (box: HTMLDivElement | null): Promise<HTMLImageElement | undefined> => svgImage(box?.querySelector("svg"));
