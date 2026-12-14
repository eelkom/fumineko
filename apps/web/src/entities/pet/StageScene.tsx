"use client";

import type { Wear, WearSlot, YardTheme } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { Alley, ALLEY_GROUND_INSET, YARD_ALLEY_HEIGHT } from "./Alley";
import { PetWear, type DecorItem } from "./decorArt";
import { HomeMark } from "./HomeMark";
import { Pet } from "./Pet";
import type { Sky } from "./sky";
import styles from "./StageScene.module.css";
import { YardWeather } from "./YardWeather";

/** 무대 높이. 마당 무대의 골목과 같다 */
const SCENE_HEIGHT = YARD_ALLEY_HEIGHT;
/** 마당 테마의 눈과 꽃잎이 사라지는 골목 땅 선 */
const SCENE_GROUND = SCENE_HEIGHT - ALLEY_GROUND_INSET;

/**
 * 마당 무대와 같은 골목과 문패에 짧은 후미가 입은 것을 그리고, 마당 테마면 눈이나 꽃잎이 내린다.
 * 꾸미기 미리보기와 마당 테마 칸 그림(줄인 무대, still이면 멈춘 한 장면)이 같이 쓴다. 부모가 크기와 테두리를 정한다
 */
export function StageScene({ sky, glow, wear, still = false }: { sky: Sky; glow: boolean; wear: Wear; still?: boolean }) {
  const tYard = useTranslations("yard");
  return (
    <>
      <svg className={styles.art} aria-hidden="true">
        <Alley sky={sky} height={SCENE_HEIGHT} glow={glow} />
        <HomeMark label={tYard("stage.home")} />
      </svg>
      <span className={styles.fumi}>
        <Pet links={[]} moodColor="var(--color-mood-4)" expression="good" />
        <PetWear className={styles.wear} head={wear.head} neck={wear.neck} />
      </span>
      {wear.yard && <YardWeather theme={wear.yard} ground={SCENE_GROUND} still={still} />}
    </>
  );
}

/**
 * 옷과 마당 칸 그림. 옷은 짧은 후미가 그 옷을 입은 모습(머리가 칸 오른쪽에 오고 꼬리는 왼쪽 밖으로 잘린다),
 * 마당 테마는 그 테마의 멈춘 무대를 줄인 것이다. 없음 칸(item이 null)은 아무것도 입지 않은 모습이다
 */
export function DecorThumb({ slot, item, locked = false }: { slot: WearSlot; item: DecorItem | YardTheme | null; locked?: boolean }) {
  const dim = locked ? "" : undefined;
  if (slot === "yard") {
    return (
      <span className={styles.thumbStage} data-locked={dim} aria-hidden="true">
        {/* 칸 그림은 테마만 비교하도록 Figma 칸처럼 늘 낮 하늘이다 */}
        <span className={styles.thumbScene}>
          <StageScene sky="day" glow={false} wear={item ? { yard: item as YardTheme } : {}} still />
        </span>
      </span>
    );
  }
  return (
    <span className={styles.thumb} data-slot={slot} data-locked={dim} aria-hidden="true">
      <Pet links={[]} moodColor="var(--color-mood-4)" expression="good" />
      {item && <PetWear className={styles.wear} {...{ [slot]: item }} />}
    </span>
  );
}
