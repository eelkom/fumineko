"use client";

import { SHARE_SIZES, addDays, localDateToDate, type MonthlyReport, type ShareRatio } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { useSignLine } from "@/entities/pet/useSignLine";
import { faceImage, fontVarOf, svgImage } from "./cardCanvas";
import { EmptyFrameSvg, SvgStamp, type StampFace } from "@/entities/stamp/Stamp";
import { CARD_ART_PARTS, drawMonthCard, type MonthCardContent } from "./drawMonthCard";
import { primaryFontFamily } from "./drawNoteCard";
import { Sheet } from "@/shared/ui/Sheet";
import { ShareFrame, ShareSaveButton, shareStyles } from "./ShareFrame";

export interface MonthShareSheetProps {
  report: MonthlyReport;
  /** 오늘(YYYY-MM-DD). 그달 칸이면 화면 달력처럼 굵은 숫자와 막대를 그린다 */
  today: string;
  /** 화면 담장 달력과 같은 후미 그림. CARD_ART_PARTS 이름마다 data-art 상자 안에 SVG 하나. 숨겨 그린 뒤 이미지로 옮긴다 */
  art?: ReactNode;
  /** 그 언어로 적은 달 이름(11월)과 카드 제목(11월의 후미), 요약(편지 18통을 맡겼어요.) */
  month: string;
  title: string;
  summary: string;
  onClose: () => void;
}

/**
 * 월간 카드 공유 시트. 답장 엽서와 같은 공유 창 틀(공용 시트와 ShareFrame)에 카드 미리보기, 비율 세그먼트,
 * 아래 고정 이미지 저장을 둔다. 카드에는 쪽지와 한 줄 기록 없이 담장 달력과 후미의 한 줄만 든다.
 * 카드는 이 기기에서 그리고 링크는 없다(그달 기록은 주소에 담지 않는다).
 */
export default function MonthShareSheet({ report, today, art, month, title, summary, onClose }: MonthShareSheetProps) {
  const t = useTranslations();
  const locale = useLocale();
  const character = LEAD;
  const face = useRef<HTMLDivElement>(null);
  const stamps = useRef<HTMLDivElement>(null);
  const artBox = useRef<HTMLDivElement>(null);
  const format = useFormatter();
  const weekdays = useMemo(() => {
    const firstSunday = addDays(report.start, -report.leadingBlanks);
    return Array.from({ length: 7 }, (_, i) => format.dateTime(localDateToDate(addDays(firstSunday, i)), { weekday: "short" }));
  }, [report.start, report.leadingBlanks, format]);
  const [ratio, setRatio] = useState<ShareRatio>("story");
  const sign = useSignLine();
  const [card, setCard] = useState<{ url: string; blob: Blob; ratio: ShareRatio; fits: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const previewUrl = useRef("");
  const eyebrow = useMemo(() => new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(`${report.start}T12:00:00`)).toUpperCase(), [report.start]);

  // 보이던 미리보기는 새 카드가 나올 때까지 두고, 떠날 때 지운다
  useEffect(() => () => URL.revokeObjectURL(previewUrl.current), []);

  useEffect(() => {
    let cancelled = false;
    const cheer = t("monthShare.cheer", { month });
    void renderMonthCard(fontVarOf(locale), { face: face.current, stamps: stamps.current, art: artBox.current }, { ratio, eyebrow, title, summary, leadingBlanks: report.leadingBlanks, days: report.days, today, weekdays, cheer, sign, wordmark: t("meta.wordmark") })
      .then((made) => {
        if (cancelled) return;
        if (!made) {
          // 이전 비율 카드를 저장하지 않게 지운다
          setCard(null);
          setFailed(true);
          return;
        }
        const url = URL.createObjectURL(made.blob);
        URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = url;
        setFailed(false);
        setCard({ url, blob: made.blob, ratio, fits: made.fits });
      })
      .catch(() => {
        if (cancelled) return;
        setCard(null);
        setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ratio, month, sign, locale, eyebrow, title, summary, report, today, weekdays, character, t]);

  const fileName = `fumineko-${report.start.slice(0, 7)}.png`;
  const preview = card && (
    // eslint-disable-next-line @next/next/no-img-element -- 기기에서 막 그린 blob 이미지라 최적화할 원본이 없다
    <img className={shareStyles.preview} data-ratio={card.ratio} data-fits={card.fits} src={card.url} alt={t("monthShare.preview", { month })} />
  );
  const save = <ShareSaveButton card={card} fileName={fileName} />;
  const notes = failed && (
    <p className={shareStyles.note} role="alert">
      {t("monthShare.failed")}
    </p>
  );

  return (
    <Sheet title={t("monthShare.title", { month })} closeLabel={t("monthShare.close")} onClose={onClose} className={shareStyles.sheet}>
      <ShareFrame
        preview={preview}
        ratio={ratio}
        onRatio={setRatio}
        switches={[]}
        notes={notes}
        actions={save}
      >
        <div ref={face} className={shareStyles.hidden} aria-hidden="true">
          <CharacterFace character={character} size={160} />
        </div>
        <CardStamps ref={stamps} />
        <div ref={artBox} className={shareStyles.hidden} aria-hidden="true">
          {art}
        </div>
      </ShareFrame>
    </Sheet>
  );
}

/** 월간 카드 한 장을 그려 PNG로 만든다. 언어 글꼴과 라틴 글꼴이 다 내려온 뒤에 그려야 글자 폭과 모양이 맞는다 */
async function renderMonthCard(
  fontVar: string,
  boxes: { face: HTMLDivElement | null; stamps: HTMLDivElement | null; art: HTMLDivElement | null },
  content: Omit<MonthCardContent, "fontFamily" | "latinFamily" | "handFamily" | "face" | "stamps" | "art">,
) {
  const root = getComputedStyle(document.documentElement);
  const fontList = root.getPropertyValue(fontVar).trim() || "sans-serif";
  const latinList = root.getPropertyValue("--font-inter-tight").trim() || fontList;
  const handList = root.getPropertyValue("--font-family-hand").trim() || fontList;
  const texts = [content.title, content.summary].join("");
  const [face, stamps, art] = await Promise.all([
    faceImage(boxes.face),
    stampImages(boxes.stamps),
    artImages(boxes.art),
    document.fonts.load(`700 60px ${primaryFontFamily(fontList)}`, texts),
    document.fonts.load(`400 40px ${primaryFontFamily(fontList)}`, texts),
    document.fonts.load(`700 40px ${primaryFontFamily(latinList)}`, `${content.eyebrow}${content.wordmark}0123456789`),
    document.fonts.load(`700 30px ${primaryFontFamily(fontList)}`, (content.weekdays ?? []).join("")),
    document.fonts.load(`700 60px ${primaryFontFamily(handList)}`, `${content.cheer}${content.sign}`),
  ]);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, SHARE_SIZES[content.ratio]);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { fits } = drawMonthCard(ctx, { ...content, fontFamily: fontList, latinFamily: latinList, handFamily: handList, face, stamps, art });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return blob ? { blob, fits } : null;
}

/** 카드에 붙이는 우표 종류: 기분 다섯, 쉰 날 달, 빈 틀 */
const CARD_STAMPS = [1, 2, 3, 4, 5, "rest", "empty"] as const satisfies readonly StampFace[];
/** 화면 담장 달력의 M 우표 크기(DayStamp.module.css). 카드는 이 그림을 칸 크기로 늘여 그린다 */
const STAMP_BOX = { width: 24, height: 29 } as const;

/**
 * 화면에 숨겨 그린 우표 그림들. 화면 달력과 같은 우표 코드(SvgStamp, EmptyFrameSvg)로 그려 이미지로 옮긴다.
 * 톱니는 카드 바탕(color-bg)과 같은 종이색이다
 */
function CardStamps({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={shareStyles.hidden} aria-hidden="true">
      {CARD_STAMPS.map((kind) =>
        kind === "empty" ? (
          <EmptyFrameSvg key={kind} size="M" width={STAMP_BOX.width} height={STAMP_BOX.height} />
        ) : (
          <svg key={kind} data-face={kind} width={STAMP_BOX.width} height={STAMP_BOX.height} viewBox={`0 0 ${STAMP_BOX.width} ${STAMP_BOX.height}`}>
            <SvgStamp kind={kind} size="M" x={0} y={0} {...STAMP_BOX} edge="var(--color-bg)" />
          </svg>
        ),
      )}
    </div>
  );
}

/** 숨겨 그린 우표 그림을 종류마다 이미지로. 해독하지 못한 우표는 빠지고 카드가 대신 그린다 */
async function stampImages(box: HTMLDivElement | null): Promise<Partial<Record<StampFace, HTMLImageElement>>> {
  if (!box) return {};
  const svgs = [...box.querySelectorAll<SVGSVGElement>(":scope > svg")];
  const images = await Promise.all(svgs.map((svg) => svgImage(svg)));
  return Object.fromEntries(CARD_STAMPS.flatMap((kind, i) => (images[i] ? [[kind, images[i]]] : [])));
}

/** 숨겨 그린 담장 그림(data-art마다 SVG 하나)을 이미지로. 못 부른 것은 빠지고 카드가 얼굴 그림으로 대신한다 */
async function artImages(box: HTMLDivElement | null): Promise<MonthCardContent["art"]> {
  const images = await Promise.all(CARD_ART_PARTS.map((part) => svgImage(box?.querySelector<SVGSVGElement>(`[data-art="${part}"] svg`))));
  return Object.fromEntries(CARD_ART_PARTS.map((part, i) => [part, images[i]]));
}

