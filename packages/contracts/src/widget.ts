import { DAY_PARTS, FRIEND_IDS, HEAD_WEAR, localDateSchema, NECK_WEAR, patternIdSchema, WIDGET_STAMPS, WIDGET_TONES, YARD_THEMES } from "@fumineko/domain";
import * as z from "zod/mini";

/**
 * 앱이 홈 화면 위젯에 넘기는 자료. 앱이 이 모양의 JSON 한 벌(`WIDGET_SNAPSHOT_FILE`)을 iOS는 App Group 공유 폴더, Android는 앱 내부 저장소에 쓰고,
 * 위젯은 기기 로컬 날짜로 `days`에서 그날을 골라 배치만 한다. 오늘보다 앞이면 첫날, 마지막 날을 지났으면 마지막 날을 보인다.
 * 문구는 앱이 고른 언어로 이미 풀어 쓴 글이라 위젯은 번역 파일을 갖지 않는다. 한 줄 기록 글은 담지 않는다.
 * 모양을 바꾸면 `WIDGET_SNAPSHOT_VERSION`을 올린다. 위젯은 모르는 버전을 자료 없음으로 본다.
 * 옛 위젯이 무시해도 되는 값을 더할 때는 올리지 않는다
 */
export const WIDGET_SNAPSHOT_VERSION = 3;
export const WIDGET_SNAPSHOT_FILE = "widget.json";

const text = z.string();
/** 우표 종류. 기분 우표 `mood1`~`mood5`, 달 우표 `rest`, 빈 우표 틀 `frame`, 우표 없이 날짜만 `blank` */
const stamp = z.enum(WIDGET_STAMPS);

/** 마당 위젯 후미 표정. 위젯 그림(yard-fumi-*)이 있는 표정이고 앱 마당 표정과 이름이 같다 */
export const WIDGET_FACES = ["base", "hard", "meh", "okay", "good", "great", "reply", "rest", "sleep"] as const;

/** 마당 위젯 무대 한 칸. from시부터 다음 칸 앞까지 그린다. title은 캡션 제목(중간은 위젯이 두 줄로 나눠 싣는다) */
const widgetYardSlotSchema = z.object({
  from: z.int().check(z.minimum(0), z.maximum(23)),
  sky: z.enum(DAY_PARTS),
  face: z.enum(WIDGET_FACES),
  friends: z.array(z.enum(FRIEND_IDS)),
  tone: z.enum(WIDGET_TONES),
  title: text,
});

/** 달력 칸 하나. weekday는 그 언어의 짧은 요일, today는 굵은 날짜와 밑줄을 둔다 */
const widgetCellSchema = z.object({
  date: localDateSchema,
  day: z.int().check(z.minimum(1), z.maximum(31)),
  weekday: text,
  stamp,
  today: z.boolean(),
});

const widgetDaySchema = z.object({
  date: localDateSchema,
  /** 후미 작은, 중간(무료 기록 위젯). state는 그림(잠듦, 기본, 반가움, 쉼)을 고르고, band는 허리 우표 무늬(엉덩이 쪽부터 머리 쪽까지) */
  fumi: z.object({
    state: z.enum(["waiting", "sent", "rested"]),
    stamp,
    /** 후미와 만난 지 N일 */
    met: text,
    status: text,
    bubble: text,
    band: z.array(patternIdSchema),
  }),
  /** 감정 달력 중간. 그날로 끝나는 7일 */
  week: z.object({ title: text, subtitle: text, days: z.array(widgetCellSchema).check(z.length(7)) }),
  /** 감정 달력 큰. 그날이 든 달을 일요일 시작 격자로, 1일 앞에 leadingBlanks칸을 비운다. weekdays는 일요일부터 */
  month: z.object({
    title: text,
    subtitle: text,
    weekdays: z.array(text).check(z.length(7)),
    leadingBlanks: z.int().check(z.minimum(0), z.maximum(6)),
    days: z.array(widgetCellSchema).check(z.minLength(28), z.maxLength(31)),
  }),
  /**
   * 후미의 편지 중간. 본문은 위젯이 세 줄에서 말줄임한다.
   * 소식을 끈 사람은 off가 true이고 본문은 그날 소식 대신 소식을 받으면 편지가 온다는 한 줄이다
   */
  letter: z.object({ date: text, body: text, sign: text, off: z.boolean() }),
  /**
   * 마당 중간과 큰. met은 중간 캡션의 "만난 지 N일", metLong은 큰 캡션의 "후미와 만난 지 N일", postmark는 중간 소인의 날짜다.
   * slots는 from 순서이고 첫 칸은 0시다
   */
  yard: z.object({
    met: text,
    metLong: text,
    postmark: text,
    head: z.optional(z.enum(HEAD_WEAR)),
    neck: z.optional(z.enum(NECK_WEAR)),
    theme: z.nullable(z.enum(YARD_THEMES)),
    slots: z.array(widgetYardSlotSchema).check(z.minLength(1)),
  }),
});

export const widgetSnapshotSchema = z.object({
  version: z.literal(WIDGET_SNAPSHOT_VERSION),
  locale: z.enum(["ko", "en", "ja"]),
  /**
   * 단골인가. 마당, 감정 달력, 편지 위젯은 단골일 때만 열리고 아니면 잠긴 모습이다.
   * source는 무엇으로 열렸는가다(단골이 아니면 null). Android 위젯은 스토어 구매면 기기의 Play 구매를 다시 묻고, 계정 기록이면 until만 본다. iOS 위젯은 읽지 않는다.
   * until은 갱신하지 않는 단골(끝나는 체험, 해지한 구독)이 끝나는 ISO 시각이고, 위젯은 그 시각부터 잠근다. 갱신되거나 평생이면 null이다
   */
  dangol: z.object({ regular: z.boolean(), source: z.nullable(z.enum(["store", "account"])), until: z.nullable(text) }),
  /** 마당 위젯 캡션의 머리 글("FUMI'S YARD"), 집 간판 글("후미네"), 0시부터 23시까지의 시각 글("저녁 6시") */
  yard: z.object({ label: text, home: text, hours: z.array(text).check(z.length(24)) }),
  /** 잠긴 위젯의 위젯 이름과 두 줄 */
  lock: z.object({ yard: text, calendar: text, letter: text, body: text, action: text }),
  /** 오늘부터 날짜 순서로 이어진 날들 */
  days: z.array(widgetDaySchema).check(z.minLength(1)),
});
export type WidgetSnapshot = z.infer<typeof widgetSnapshotSchema>;
export type WidgetSnapshotDay = WidgetSnapshot["days"][number];
export type WidgetSnapshotCell = WidgetSnapshotDay["week"]["days"][number];
export type WidgetSnapshotYardSlot = WidgetSnapshotDay["yard"]["slots"][number];
