"use client";

import { canPick, currentProfile, HEAD_WEAR, NECK_WEAR, shownWear, YARD_THEMES, type Wear, type WearSlot, type YardTheme } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useRegular } from "@/entities/dangol/useRegular";
import { useSky } from "@/entities/pet/Alley";
import type { DecorItem } from "@/entities/pet/decorArt";
import { DecorThumb, StageScene } from "@/entities/pet/StageScene";
import { useHasBox } from "@/entities/pet/useHasBox";
import { appPath, DECORATE_NECK_HASH } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Decorate.module.css";

/** 자리마다 고르는 칸. 맨 앞은 없음 칸(마당은 기본 마당)이다 */
const CHOICES: Readonly<Record<WearSlot, readonly (DecorItem | YardTheme)[]>> = { head: HEAD_WEAR, neck: NECK_WEAR, yard: YARD_THEMES };
const SLOTS: readonly WearSlot[] = ["head", "neck", "yard"];

/** 주소의 #neck으로 처음 열 탭을 고른다. 후미 탭의 목도리 칸이 목 탭으로 연다 */
const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const hashSlot = (): WearSlot => (window.location.hash === DECORATE_NECK_HASH ? "neck" : "head");

/**
 * 꾸미기 화면(Figma 252:9163, 목 탭 252:9627, 무료 252:10033). 위 미리보기 무대에서 짧은 후미가 입은 것을 보고,
 * 단골이 아니고 단골 상자에 넣어 둔 것이 있으면 맨 위 한 줄이 단골 상자로 간다.
 * 머리와 목 탭에서 하나씩 고르면 바로 마당에 입혀지고, 마당 탭(252:9733)에서 고른 테마는 마당 무대를 바꾼다. 단골이 아니면 칸이 잠겨 있고, 잠긴 칸과 "단골 혜택 보기"가 단골 창을 연다
 */
export function DecorateScreen() {
  const t = useTranslations("yard.decorate");
  const tApp = useTranslations("app");
  const tBox = useTranslations("yard.box");
  const locale = useLocale();
  const regular = useRegular();
  const hasBox = useHasBox();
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

  // 단골이 아니어도 결제한 적이 있으면 받은 계절 선물은 고를 수 있다. 없음 칸은 잠기지 않는다
  const isLocked = (item: DecorItem | YardTheme | null) => item !== null && !canPick(yard, regular, item);
  const choose = (item: DecorItem | YardTheme | null) => {
    if (isLocked(item)) {
      setDoor(true);
      return;
    }
    // 단골이 아닐 때 없음 칸은 보이는 것(입힌 계절 선물)을 벗길 때만 쓴다. 감춰 둔 옷은 상자에 그대로 둔다
    if (item === null && !regular && worn === null) return;
    void wearIt(slot, item as Wear[typeof slot] | null);
  };
  const boxed = !regular && hasBox;

  return (
    <>
      <BackHead title={t("title")} backHref={appPath(locale, "/app/me")} backLabel={tApp("back")} />
      <div className={styles.page}>
        {boxed && (
          <Link href={appPath(locale, "/app/me/decorate/box")} className={styles.boxLine} data-press>
            {tBox("entry")}
          </Link>
        )}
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
            const locked = isLocked(item);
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
                  <DecorThumb slot={slot} item={item} locked={locked} />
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
