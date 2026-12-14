"use client";

import { currentProfile, HEAD_WEAR, NECK_WEAR, shownWear, YARD_THEMES, type Wear, type WearSlot, type YardTheme } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useSyncExternalStore } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useRegular } from "@/entities/dangol/useRegular";
import { Alley, ALLEY_GROUND_INSET, useSky, YARD_ALLEY_HEIGHT } from "@/entities/pet/Alley";
import { PetWear, type DecorItem } from "@/entities/pet/decorArt";
import { HomeMark } from "@/entities/pet/HomeMark";
import { Pet } from "@/entities/pet/Pet";
import type { Sky } from "@/entities/pet/sky";
import { YardWeather } from "@/entities/pet/YardWeather";
import { appPath, DECORATE_NECK_HASH } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Decorate.module.css";

/** 자리마다 고르는 칸. 맨 앞은 없음 칸(마당은 기본 마당)이다 */
const CHOICES: Readonly<Record<WearSlot, readonly (DecorItem | YardTheme)[]>> = { head: HEAD_WEAR, neck: NECK_WEAR, yard: YARD_THEMES };
const SLOTS: readonly WearSlot[] = ["head", "neck", "yard"];
/** 미리보기 무대 높이. 마당 무대의 골목과 같다 */
const PREVIEW_HEIGHT = YARD_ALLEY_HEIGHT;
/** 마당 테마의 눈과 꽃잎이 사라지는 골목 땅 선 */
const PREVIEW_GROUND = PREVIEW_HEIGHT - ALLEY_GROUND_INSET;

/** 주소의 #neck으로 처음 열 탭을 고른다. 후미 탭의 목도리 칸이 목 탭으로 연다 */
const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const hashSlot = (): WearSlot => (window.location.hash === DECORATE_NECK_HASH ? "neck" : "head");

/**
 * 꾸미기 화면(Figma 252:9163, 목 탭 252:9627, 무료 252:10033). 위 미리보기 무대에서 짧은 후미가 입은 것을 보고,
 * 머리와 목 탭에서 하나씩 고르면 바로 마당에 입혀지고, 마당 탭(252:9733)에서 고른 테마는 마당 무대를 바꾼다. 단골이 아니면 칸이 잠겨 있고, 잠긴 칸과 "단골 혜택 보기"가 단골 창을 연다
 */
export function DecorateScreen() {
  const t = useTranslations("yard.decorate");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const regular = useRegular();
  const yard = useAppStore((s) => currentProfile(s.profiles)?.yard);
  const wearIt = useAppStore((s) => s.wear);
  const fromHash = useSyncExternalStore(subscribeHash, hashSlot, () => "head" as const);
  const [picked, setPicked] = useState<WearSlot | null>(null);
  const slot = picked ?? fromHash;
  const [door, setDoor] = useState(false);
  const panelId = useId();
  const wear = shownWear(yard, regular);
  const worn = wear[slot] ?? null;
  const nameOf = (s: WearSlot, item: DecorItem | YardTheme | null) => {
    if (s === "yard") return t(`themes.${(item as YardTheme | null) ?? "basic"}`);
    return item ? t(`items.${item as DecorItem}`) : t("none");
  };

  const choose = (item: DecorItem | YardTheme | null) => {
    if (!regular) {
      if (item !== null) setDoor(true);
      return;
    }
    void wearIt(slot, item as Wear[typeof slot] | null);
  };

  return (
    <>
      <BackHead title={t("title")} backHref={appPath(locale, "/app/me")} backLabel={tApp("back")} />
      <div className={styles.page}>
        <Preview wear={wear} regular={regular} label={t("preview")} />

        <div className={styles.tabs} role="tablist">
          {SLOTS.map((s) => (
            <button key={s} type="button" role="tab" id={`${panelId}-${s}`} aria-selected={s === slot} aria-controls={panelId} className={styles.tab} onClick={() => setPicked(s)}>
              {t(`tabs.${s}`)}
            </button>
          ))}
        </div>

        <div className={styles.grid} role="tabpanel" id={panelId} aria-labelledby={`${panelId}-${slot}`} data-slot={slot}>
          {[null, ...CHOICES[slot]].map((item) => {
            const on = item === worn;
            const name = nameOf(slot, item);
            const locked = !regular && item !== null;
            return (
              <div key={item ?? "none"} className={styles.cell}>
                <button
                  type="button"
                  className={styles.choice}
                  aria-pressed={on}
                  aria-label={locked ? `${name} ${t("locked")}` : name}
                  onClick={() => choose(item)}
                  data-press
                >
                  {slot === "yard" ? (
                    <span className={styles.thumbStage} data-locked={locked ? "" : undefined} aria-hidden="true">
                      {/* 칸 그림은 테마만 비교하도록 Figma 칸처럼 늘 낮 하늘이다 */}
                      <span className={styles.thumbScene}>
                        <StageScene sky="day" glow={false} wear={item ? { yard: item as YardTheme } : {}} still />
                      </span>
                    </span>
                  ) : (
                    <span className={styles.art} data-locked={locked ? "" : undefined} aria-hidden="true">
                      <Pet links={[]} moodColor="var(--color-mood-4)" expression="good" />
                      {/* 칸 목록이 CHOICES[slot]이라 그 자리의 옷만 온다. 지금 탭 자리에 그 옷을 입힌다 */}
                      {item && <PetWear className={styles.wear} {...{ [slot]: item }} />}
                    </span>
                  )}
                  <span className={styles.name} aria-hidden="true">
                    {name}
                  </span>
                </button>
                {/* 딱지 글자가 버튼 이름("방울 모자 단골에게 열려요")과 어긋나지 않게 버튼 밖 같은 자리에 둔다 */}
                {locked && <LockBadge label={t("badge")} />}
              </div>
            );
          })}
        </div>

        {regular ? (
          <p className={styles.note}>{slot === "yard" ? t("yardNote") : t("note")}</p>
        ) : (
          <>
            <p className={styles.note} data-locked="">
              {t("lockedNote")}
            </p>
            <button type="button" className={styles.cta} onClick={() => setDoor(true)} data-press>
              {t("cta")}
            </button>
          </>
        )}
      </div>
      {door && <DangolDoor onClose={() => setDoor(false)} />}
    </>
  );
}

/** 미리보기 무대. 하늘은 지금 시각의 하늘이고 단골이면 하늘 효과가 있다 */
function Preview({ wear, regular, label }: { wear: Wear; regular: boolean; label: string }) {
  const sky = useSky();
  return (
    <div className={styles.preview} role="img" aria-label={label}>
      <StageScene sky={sky} glow={regular} wear={wear} />
    </div>
  );
}

/**
 * 마당 무대와 같은 골목과 문패에 짧은 후미가 입은 것을 그리고, 마당 테마면 눈이나 꽃잎이 내린다.
 * 미리보기와 마당 탭 칸 그림(줄인 무대, still이면 멈춘 한 장면)이 같이 쓴다
 */
function StageScene({ sky, glow, wear, still = false }: { sky: Sky; glow: boolean; wear: Wear; still?: boolean }) {
  const tYard = useTranslations("yard");
  return (
    <>
      <svg className={styles.previewArt} aria-hidden="true">
        <Alley sky={sky} height={PREVIEW_HEIGHT} glow={glow} />
        <HomeMark label={tYard("stage.home")} />
      </svg>
      <span className={styles.previewFumi}>
        <Pet links={[]} moodColor="var(--color-mood-4)" expression="good" />
        <PetWear className={styles.wear} head={wear.head} neck={wear.neck} />
      </span>
      {wear.yard && <YardWeather theme={wear.yard} ground={PREVIEW_GROUND} still={still} />}
    </>
  );
}

/** 잠긴 칸 귀퉁이의 "단골" 딱지(Figma 252:10116): 갈색 네모에 흰 자물쇠와 글자 */
function LockBadge({ label }: { label: string }) {
  return (
    <span className={styles.badge} data-lock="" aria-hidden="true">
      <svg width="8" height="10" viewBox="0 0 8 10" fill="none" overflow="visible">
        <ellipse cx="4" cy="4" rx="3" ry="4" stroke="currentColor" strokeWidth="1.3" />
        <rect y="4" width="8" height="6" fill="currentColor" />
      </svg>
      {label}
    </span>
  );
}
