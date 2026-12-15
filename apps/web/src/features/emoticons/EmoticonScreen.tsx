"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useRegularStatus } from "@/entities/dangol/useRegular";
import { deliverImage } from "@/entities/share/deliverImage";
import { appPath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { EMOTICON_CUTS, emoticonFileName } from "./cuts";
import { EmoticonCut, type CutPropArtType } from "./EmoticonCut";
import styles from "./Emoticons.module.css";
import { renderEmoticon } from "./renderEmoticon";

/**
 * 이모티콘 화면(Figma 256:24833). 단골은 컷을 고르고, 단골이 아니면 주소로 바로 와도 단골 창을 여는 버튼만 있다.
 * 단골인지 스토어 답을 기다리는 동안은 본문을 비워, 단골에게 잠긴 안내가 잠깐 보이지 않게 한다
 */
export function EmoticonScreen() {
  const t = useTranslations("yard.emoticons");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const { regular, known } = useRegularStatus();
  // 결제 화면이 열린 채 단골이 되면 본문이 격자로 바뀌므로, 단골 창은 본문 밖에 두어 "단골이 되었어요"까지 이어지게 한다
  const [door, setDoor] = useState(false);
  return (
    <>
      <BackHead title={t("title")} backHref={appPath(locale, "/app/me")} backLabel={tApp("back")} />
      <div className={styles.page}>{known && (regular ? <EmoticonPicker /> : <LockedEmoticons onJoin={() => setDoor(true)} />)}</div>
      {door && <DangolDoor onClose={() => setDoor(false)} />}
    </>
  );
}

/** 단골이 아닐 때: 이모티콘 안내 한 줄과 단골 창을 여는 버튼 */
function LockedEmoticons({ onJoin }: { onJoin: () => void }) {
  const t = useTranslations("yard.emoticons");
  return (
    <>
      <p className={styles.lead}>{t("locked")}</p>
      <button type="button" className={styles.join} onClick={onJoin}>
        {t("join")}
      </button>
    </>
  );
}

/**
 * 20컷 격자에서 하나를 골라(처음엔 첫 컷) 사진에 저장하거나 메시지로 보낸다. 고른 컷의 그림은 고를 때마다 미리 만들어 두어
 * 버튼을 누르면 바로 공유 시트가 열린다(시트는 누른 직후에만 열린다). 그림을 만들지 못하면 버튼 대신 까닭을 한 줄 알린다
 */
function EmoticonPicker() {
  const t = useTranslations("yard.emoticons");
  const [picked, setPicked] = useState(0);
  const PropArt = useCutPropArt();
  const cuts = useRef<(HTMLDivElement | null)[]>([]);
  const prepared = usePreparedCut(cuts, picked, PropArt);
  const card = prepared.state === "ready" ? prepared.card : null;
  const deliver = (how: "save" | "send") => {
    if (card) void deliverImage(card, emoticonFileName(picked), how);
  };

  return (
    <>
      <p className={styles.lead}>{t("lead")}</p>
      <ul className={styles.grid}>
        {EMOTICON_CUTS.map((cut, i) => (
          <li key={cut.key}>
            <button type="button" className={styles.cell} aria-pressed={i === picked} aria-label={t(`cuts.${cut.key}`)} onClick={() => setPicked(i)}>
              <span className={styles.cellArt}>
                <EmoticonCut
                  ref={(el) => {
                    cuts.current[i] = el;
                  }}
                  cut={cut}
                  caption={t(`cuts.${cut.key}`)}
                  PropArt={PropArt}
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {prepared.state === "failed" && (
        <p className={styles.failed} role="status">
          {t("failed")}
        </p>
      )}
      <div className={styles.bar}>
        <button type="button" className={styles.save} disabled={!card} onClick={() => deliver("save")}>
          {t("save")}
        </button>
        <button type="button" className={styles.send} disabled={!card} onClick={() => deliver("send")}>
          {t("send")}
        </button>
      </div>
    </>
  );
}

/** 친구와 소품 그림을 따로 불러온다. 받기 전에는 null */
function useCutPropArt(): CutPropArtType | null {
  const [art, setArt] = useState<{ Art: CutPropArtType } | null>(null);
  useEffect(() => {
    let live = true;
    void import("./CutPropArt").then((m) => {
      if (live) setArt({ Art: m.default });
    });
    return () => {
      live = false;
    };
  }, []);
  return art?.Art ?? null;
}

type Prepared = { state: "making" } | { state: "failed" } | { state: "ready"; card: { url: string; blob: Blob } };

/**
 * 고른 컷을 저장할 PNG로 미리 만든다. 소품이 있는 컷은 소품 그림을 받은 뒤에 만든다.
 * 다른 컷을 고르면 앞의 그림 주소를 풀고 새로 만든다
 */
function usePreparedCut(cuts: React.RefObject<(HTMLDivElement | null)[]>, picked: number, PropArt: CutPropArtType | null): Prepared {
  const [made, setMade] = useState<{ index: number; result: Exclude<Prepared, { state: "making" }> } | null>(null);
  const waitsForArt = EMOTICON_CUTS[picked]?.prop !== undefined && PropArt === null;
  useEffect(() => {
    const cut = cuts.current[picked];
    if (!cut || waitsForArt) return;
    let live = true;
    let url: string | null = null;
    const fail = () => {
      if (live) setMade({ index: picked, result: { state: "failed" } });
    };
    void renderEmoticon(cut)
      .then((blob) => {
        if (!live) return;
        if (!blob) return fail();
        url = URL.createObjectURL(blob);
        setMade({ index: picked, result: { state: "ready", card: { url, blob } } });
      })
      .catch(fail);
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [cuts, picked, waitsForArt]);
  return made?.index === picked ? made.result : { state: "making" };
}
