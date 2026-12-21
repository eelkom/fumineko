/**
 * 기기에서 카드를 그릴 때 쪽지 카드와 월간 카드가 함께 쓰는 도우미: 언어 글꼴 변수, 숨겨 그린 얼굴 SVG를 이미지로.
 */
/** 언어마다 카드를 그리는 글꼴. 값은 fonts.ts와 fontsJa.ts(일본어 화면에만 있다)가 정한 CSS 변수에서 읽는다 */
export const FONT_VAR = { ko: "--font-noto-sans-kr", ja: "--font-noto-sans-jp", en: "--font-inter-tight" } as const;
export const fontVarOf = (locale: string): string => (locale in FONT_VAR ? FONT_VAR[locale as keyof typeof FONT_VAR] : FONT_VAR.ko);

/** 후미의 말(답장, 서명)을 그리는 손글씨. 한국어와 영어는 개구, 일본어는 하치마루 팝 */
export const HAND_VAR = { ko: "--font-gaegu", ja: "--font-hachi-maru-pop", en: "--font-gaegu" } as const;
export const handVarOf = (locale: string): string => (locale in HAND_VAR ? HAND_VAR[locale as keyof typeof HAND_VAR] : HAND_VAR.ko);

/**
 * 화면에 숨겨 그린 SVG를 이미지 안에서 그대로 그려지는 SVG 글로. 이미지 안에서는 CSS(모듈 클래스, 변수)가 따라가지 않아,
 * 화면에서 숨겨 둔 부분(투명도 0, display none)은 사본에서 지우고, 변수(var(--…))는 value가 주는 지금 값을 속성에 맞게 이스케이프해 바꿔 넣는다.
 */
export function svgMarkup(svg: SVGSVGElement, value: (name: string) => string, options: SvgCopyOptions = {}): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const shown = [svg, ...svg.querySelectorAll("*")];
  const copied = [copy, ...copy.querySelectorAll("*")];
  shown.forEach((el, i) => {
    const style = getComputedStyle(el);
    if (i > 0 && (style.opacity === "0" || style.display === "none" || (options.dropText && el.localName === "text"))) copied[i]?.remove();
  });
  copy.setAttribute("overflow", "visible");
  if (options.size) {
    copy.setAttribute("width", `${options.size.width}`);
    copy.setAttribute("height", `${options.size.height}`);
  }
  return new XMLSerializer().serializeToString(copy).replace(/var\((--[\w-]+)\)/g, (_, name: string) => escapeXml(value(name).trim() || "transparent"));
}

/** 속성 안에 넣을 값. 글꼴 이름의 큰따옴표가 속성을 닫아 SVG 전체가 깨지지 않게 한다 */
const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/**
 * SVG 사본을 만들 때 더 하는 일. size는 CSS가 정한 크기(100%, auto)를 그 자리 px로 박아 이미지가 기본 크기(300x150)로 그려지지 않게 하고,
 * dropText는 SVG 안 글을 뺀다(이미지 안에서는 웹 글꼴을 쓰지 못해 글은 캔버스가 따로 쓴다)
 */
export interface SvgCopyOptions {
  size?: { width: number; height: number };
  dropText?: boolean;
}

/** 화면에 숨겨 그린 SVG를 캔버스에 넣을 이미지로. 변수는 그 SVG 자리에서 물려받은 지금 값(감싼 상자가 준 털색 포함)으로 바꾼다. 해독하지 못하면 undefined */
export async function svgImage(svg: SVGSVGElement | null | undefined, options?: SvgCopyOptions): Promise<HTMLImageElement | undefined> {
  if (!svg) return undefined;
  const root = getComputedStyle(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup(svg, (name) => root.getPropertyValue(name), options))}`;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}

/** 화면에 숨겨 그린 캐릭터 얼굴 SVG를 캔버스에 넣을 이미지로 */
export const faceImage = (box: HTMLDivElement | null): Promise<HTMLImageElement | undefined> => svgImage(box?.querySelector("svg"));
