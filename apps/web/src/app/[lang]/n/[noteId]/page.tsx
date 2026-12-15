import { withoutBreakMarks } from "@fumineko/i18n/locales";
import { ALL_NOTE_IDS, DEFAULT_CHARACTER, isNoteId } from "@fumineko/domain";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { NotePageStartLink, NotePageView } from "@/entities/share/NotePageAnalytics";
import styles from "./page.module.css";

type Props = { params: Promise<{ lang: string; noteId: string }> };

/** 쪽지 풀의 모든 쪽지를 언어마다 빌드 때 만든다. 풀에 없는 id는 404다 */
export const generateStaticParams = () => ALL_NOTE_IDS.map((noteId) => ({ noteId }));
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, noteId } = await params;
  if (!isNoteId(noteId)) return {};
  const t = await getTranslations({ locale: lang });
  const name = t(`character.${DEFAULT_CHARACTER}`);
  const title = t("share.from", { name });
  const description = withoutBreakMarks(t(`note.items.${noteId}`));
  // openGraph는 부모 값을 통째로 덮으므로 제목과 설명을 여기서 함께 채운다. 이미지는 같은 폴더의 opengraph-image가 붙인다
  return { title, description, openGraph: { type: "article", title, description } };
}

/**
 * 공유한 쪽지 링크를 연 사람이 보는 페이지. 쪽지 글과 후미, 앱으로 들어가는 버튼뿐이다. 연 것과 버튼을 누른 것은 이용 분석으로 센다.
 * 공유한 사람의 날짜, 한 줄, 기분, 지어 준 이름은 링크에 없어 이 페이지에도 없다(ADR 0009).
 */
export default async function NoteSharePage({ params }: Props) {
  const { lang, noteId } = await params;
  if (!isNoteId(noteId)) notFound();
  setRequestLocale(lang);
  const t = await getTranslations();
  const name = t(`character.${DEFAULT_CHARACTER}`);
  return (
    <main className={styles.page}>
      <article className={styles.card}>
        <p className={styles.eyebrow}>{t("share.from", { name })}</p>
        <h1 className={styles.note}>{t(`note.items.${noteId}`)}</h1>
        <div className={styles.face}>
          <CharacterFace character={DEFAULT_CHARACTER} size={96} />
        </div>
        <p className={styles.app}>{t("meta.name")}</p>
      </article>
      <p className={styles.intro}>{t("share.pageIntro")}</p>
      <NotePageStartLink className={styles.start}>{t("share.start")}</NotePageStartLink>
      <NotePageView />
    </main>
  );
}
