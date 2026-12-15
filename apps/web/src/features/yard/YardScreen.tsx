"use client";

import { behaviorOpen, dayPart, fumiPose, latestEntryByDate, lengthCm, lightsAreOff, metDay, shownWear, toLocalDate, yardLog, yardSpeech, yardStatus, yardVisitors, type FriendId } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo } from "react";
import { useRegularStatus } from "@/entities/dangol/useRegular";
import { LEAD } from "@/entities/pet/useCharacter";
import { billing } from "@/platform/billing/service";
import { isAppBuild } from "@/platform/buildTarget";
import { formatLength } from "@/shared/lib/formatLength";
import { useAppStore } from "@/store/AppStoreProvider";
import { clock, doingText, footerText, heartText, lineKey, logText, speechText } from "./yardText";
import { useYard } from "./useYard";
import { useYardAnswer } from "./useYardAnswer";
import { DangolEntrances } from "./DangolEntrances";
import { FriendDayOffer } from "./FriendDayOffer";
import { SeasonGift } from "./SeasonGift";
import { HeartRow } from "./HeartRow";
import { YardActions } from "./YardActions";
import { usePetFumi } from "./usePetFumi";
import { usePurr } from "./usePurr";
import { YardSnapshot } from "./YardSnapshot";
import { YardStage } from "./YardStage";
import styles from "./Yard.module.css";


/**
 * 후미 탭의 후미네 마당. 위에서부터 숫자 셋(만난 지 N일, 허리, 만난 친구), 마당 이름과 지금 시각, 무대, 아이콘 셋,
 * 후미 마음, 지금 후미는, 오늘 후미네 기록과 안내 한 줄, 맨 아래 단골 입구(잠긴 꾸미기와 카드)다. 무엇을 말하고 적을지는 domain 규칙(yardSpeech, yardAnswer, yardStatus, yardLog)이 고른다
 */
export function YardScreen() {
  const t = useTranslations("yard");
  const tName = useTranslations("character");
  const locale = useLocale();
  const segments = useAppStore((s) => s.segments);
  const { scene: seen, first, ready } = useYard();
  // 단골이면 날마다 친구가 오고 하늘이 바뀌며 입힌 옷이 보인다
  const { regular, paid } = useRegularStatus();
  const scene = useMemo(() => ({ ...seen, regular }), [seen, regular]);
  const { state } = scene;
  const name = (id: FriendId) => tName(id);
  const today = toLocalDate(scene.now);
  const hour = scene.now.getHours();
  const asleep = lightsAreOff(state, today, hour);
  const night = dayPart(hour) === "night";
  const day = metDay(scene.firstMet, today);
  const todayEntry = latestEntryByDate(scene.entries).get(today);
  const todayMood = todayEntry?.mood ?? null;
  const answer = useYardAnswer(today, todayEntry);
  const speech = ready ? yardSpeech(scene, first) : null;
  const visitors = yardVisitors({ metDay: day, regular, hour });
  const meetRegularFriends = useAppStore((s) => s.meetRegularFriends);
  useEffect(() => {
    if (regular) void meetRegularFriends();
  }, [regular, today, meetRegularFriends]);
  const status = yardStatus(scene);
  const doing = doingText(t, status.doing, name);
  const rows = useMemo(() => yardLog(scene), [scene]);
  const length = useMemo(() => formatLength(lengthCm(segments), locale), [segments, locale]);
  const logId = useId();
  // 웹은 "단골은 앱에서 열려요" 시트, 결제할 수 있는 앱은 결제 화면을 연다. 결제가 없는 앱(Android)에는 두지 않는다
  const showDangolEntrances = !isAppBuild || billing.available;
  const pet = usePetFumi();
  const { purring, purr } = usePurr();
  // 쓰다듬기 아이콘도 무대의 후미를 문지른 것과 똑같이 골골하게 한다
  const petFromIcon = () => {
    purr();
    pet();
  };
  const friendLine = (friend: FriendId) => t(`friendLine.${friend}.${lineKey(day)}`);
  const stageProps = {
    now: scene.now,
    pose: fumiPose(scene),
    headTurn: behaviorOpen(state, "headTurn"),
    leaves: state.leaves,
    visitors,
    regular,
    wear: shownWear(scene.state, regular),
    todayMood,
  };

  return (
    <div className={styles.yard}>
      <dl className={styles.numbers} aria-label={t("numbers.label")}>
        <div>
          <dt>{t("numbers.met")}</dt>
          <dd>{t("numbers.metValue", { n: day })}</dd>
        </div>
        <div>
          <dt>{t("numbers.length")}</dt>
          <dd>{length}</dd>
        </div>
        <div>
          <dt>{t("numbers.friends")}</dt>
          <dd>{t("numbers.friendsValue", { n: state.friendsMet?.length ?? 0 })}</dd>
        </div>
      </dl>

      <div className={styles.titleRow}>
        <h2 className={styles.title}>{t("title")}</h2>
        <span className={styles.titleSide}>
          <time className={styles.clock} dateTime={scene.now.toISOString()}>
            {clock(t, scene.now)}
          </time>
          {(regular || showDangolEntrances) && (
            <YardSnapshot
              regular={regular}
              stage={<YardStage {...stageProps} still speech="" answer="" friendLine={() => ""} />}
              stampFace={visitors[0] ?? LEAD}
              mood={todayMood}
              todayLine={todayEntry?.note || null}
              today={today}
            />
          )}
        </span>
      </div>
      <YardStage {...stageProps} speech={speech ? speechText(t, speech, name) : ""} answer={answer} friendLine={friendLine} petted={purring} onStroke={purr} onRub={pet} />

      <YardActions unreadLetters={state.unreadLetters} leaves={state.leaves} night={night} asleep={asleep} day={day} onPet={petFromIcon} />

      <HeartRow state={state} caption={heartText(t, status.heart)} />

      <section className={styles.doing}>
        <h3 className={styles.eyebrow}>{t("doing.label")}</h3>
        <p className={styles.doingTitle}>{doing.title}</p>
        <p className={styles.hint}>{doing.hint}</p>
      </section>

      <section className={styles.log} aria-labelledby={logId}>
        <h3 id={logId} className={styles.title}>{t("log.title")}</h3>
        <ul className={styles.rows}>
          {rows.map((row, i) => {
            const text = logText(t, row, name);
            return (
              <li key={i} className={styles.row}>
                <span className={styles.when}>{text.when}</span>
                <span>{text.what}</span>
              </li>
            );
          })}
        </ul>
        <p className={styles.hint}>{footerText(t, status.footer, name)}</p>
      </section>

      {showDangolEntrances && <DangolEntrances regular={regular} />}
      {isAppBuild && billing.available && <FriendDayOffer day={day} />}
      {isAppBuild && billing.available && <SeasonGift regular={regular} paid={paid} today={today} />}
    </div>
  );
}
