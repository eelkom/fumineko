import { ALL_NOTE_IDS, DEFAULT_CHARACTER, isNoteId, SHARE_PREVIEW_SIZE } from "@fumineko/domain";
import { LOCALES, withoutBreakMarks } from "@fumineko/i18n/locales";
import { getTranslations } from "next-intl/server";
import { ColorCanvas, ColorInk, ColorInk2, ColorInk3, ColorCream } from "@fumineko/tokens";
import { ImageResponse } from "next/og";

/** 링크 미리보기. 빌드 때 쪽지마다 한 장씩 굽는다. 쪽지와 기본 이름만 그리고 개인 기록은 없다(ADR 0009) */
export const size = SHARE_PREVIEW_SIZE;
export const contentType = "image/png";
export const alt = "Note card";
// 정적 내보내기는 언어까지 모두 적힌 값을 받는다
export const generateStaticParams = () => LOCALES.flatMap((lang) => ALL_NOTE_IDS.map((noteId) => ({ lang, noteId })));

const FONT_FAMILY: Record<string, string> = { ko: "Noto Sans KR", ja: "Noto Sans JP", en: "Inter Tight" };

/**
 * 그 이미지에 쓰인 글자만 담은 글꼴을 빌드 때 받는다. 기본 글꼴에는 한글과 가나가 없어 받지 못하면 빌드를 멈춘다
 * (깨진 글자 이미지를 배포하지 않는다).
 */
async function loadFont(family: string, text: string): Promise<ArrayBuffer> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@700&text=${encodeURIComponent(text)}`)).text();
  const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error(`og font ${family}: no font file in Google Fonts css`);
  return (await fetch(url)).arrayBuffer();
}

export default async function Image({ params }: { params: Promise<{ lang: string; noteId: string }> }) {
  const { lang, noteId } = await params;
  const t = await getTranslations({ locale: lang });
  const note = isNoteId(noteId) ? withoutBreakMarks(t(`note.items.${noteId}`)) : "";
  const from = t("share.from", { name: t(`character.${DEFAULT_CHARACTER}`) });
  const appName = t("meta.name");
  const family = FONT_FAMILY[lang] ?? "Noto Sans KR";
  const font = await loadFont(family, `${note}${from}${appName}`);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 36, background: ColorCanvas, padding: 64 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28, background: ColorCream, padding: "56px 72px", maxWidth: 1000 }}>
          <div style={{ fontSize: 30, color: ColorInk2 }}>{from}</div>
          <div style={{ fontSize: 60, fontWeight: 700, color: ColorInk, textAlign: "center", lineHeight: 1.35 }}>{note}</div>
          <div style={{ fontSize: 24, color: ColorInk3, letterSpacing: 4 }}>{appName}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: family, data: font, weight: 700, style: "normal" }] },
  );
}
