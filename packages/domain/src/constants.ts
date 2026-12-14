/** 마디 하나의 길이(cm). 허리 길이는 마디 수 × 이 값으로만 파생한다. */
export const SEGMENT_CM = 5;
/** 저장하는 한 줄의 최대 길이. 옛 기록이 이만큼까지 있어 그대로 읽고 다시 저장한다. 새로 쓰는 한도는 NOTE_INPUT_MAX */
export const NOTE_MAX = 80;
/** 새로 쓰는 한 줄의 한도(코드 포인트). 영어는 단어가 길어 두 배다 */
export const NOTE_INPUT_MAX = 30;
export const NOTE_INPUT_MAX_EN = 60;
/** 새 사용자가 처음 받는 선물 마디 수. 예전에 두 개를 받은 사람의 마디는 그대로 남는다 */
export const GIFT_SEGMENTS = 1;

/**
 * 이름은 화면 문구라 `packages/i18n`이 id로 찾는다.
 * 작은 목표는 쪽지 아래 한 줄로만 알리고, 큰 목표만 화면을 덮는 축하 창을 연다.
 */
export const MILESTONES = [
  { id: "pencil", cm: 10, size: "small" },
  { id: "baguette", cm: 65, size: "small" },
  { id: "sofa", cm: 200, size: "small" },
  { id: "car", cm: 450, size: "small" },
  { id: "bus", cm: 1200, size: "big" },
  { id: "whale", cm: 2500, size: "big" },
] as const;
export type Milestone = (typeof MILESTONES)[number];

export const MOODS = [1, 2, 3, 4, 5] as const;
export type Mood = (typeof MOODS)[number];
/** 힘들어. 회상은 이 기분의 한 줄을 꺼내지 않는다 */
export const HARD_MOOD = 1 satisfies Mood;
/** 낮은 기분(힘들어, 별로야). 이 기분을 고르면 긍정을 요구하는 질문을 보이지 않는다 */
export const isLowMood = (mood: Mood): boolean => mood <= 2;

/** 그날 기분이 마디 무늬를 정한다. 집중 마디는 따로 지그재그다. */
export const MOOD_PATTERNS = { 1: "wave", 2: "dots", 3: "stripe", 4: "knit", 5: "hearts" } as const;
export const FOCUS_PATTERN = "zigzag";
export const GIFT_PATTERN = "ribbon";
/** 특별 무늬 이름. 새 마디에는 붙지 않고, 이미 이 무늬를 지닌 마디를 읽고 그릴 때 쓴다. */
export const EPIC_PATTERNS = ["galaxy", "rainbow", "gold"] as const;

/** 25분 집중이면 임시 마디 5개. 짧은 집중도 눈에 보이도록 최소 2개. */
export const FOCUS_SEC_PER_TEMP_SEGMENT = 300;
export const FOCUS_MIN_TEMP_SEGMENTS = 2;

/** 함께 지내는 캐릭터. 기본은 후미이고 친구 셋을 고를 수 있다. 이름은 화면 문구라 `packages/i18n`이 id로 찾는다. */
export const CHARACTERS = ["fumi", "soba", "pote", "yuzu"] as const;
export type CharacterId = (typeof CHARACTERS)[number];
export const DEFAULT_CHARACTER: CharacterId = "fumi";

/**
 * 오늘의 쪽지 풀. 문구는 `packages/i18n`의 `note.items`가 id로 찾는다.
 * 위로하고 허용하는 쪽지(comfort)와 함께 기뻐하는 쪽지(joy)로 나눈다.
 */
export const NOTE_POOLS = {
  comfort: ["c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08", "c09", "c10", "c11", "c12", "c13", "c14"],
  joy: ["j01", "j02", "j03", "j04", "j05", "j06", "j07", "j08"],
} as const;
/** 처음 기록한 날의 쪽지. 1년 뒤 오늘 다시 갖다주겠다는 약속이라 풀에서 뽑지 않는다 */
export const FIRST_NOTE = "first";
/** 달이 바뀐 뒤 처음 기록한 날의 쪽지. 새 달을 가볍게 연다 */
export const NEW_MONTH_NOTE = "newMonth";
/** 새 달 쪽지를 건네기 시작한 달. 쪽지는 기록에서 파생하므로, 그 전 날짜에 이미 받은 쪽지가 바뀌지 않게 이 달부터만 건넨다 */
export const NEW_MONTH_NOTE_SINCE = "2026-12-01";
export type NoteId = (typeof NOTE_POOLS)[keyof typeof NOTE_POOLS][number] | typeof FIRST_NOTE | typeof NEW_MONTH_NOTE;
/** 최근에 받은 이만큼의 쪽지는 다시 나오지 않는다. 위로 풀보다 작아야 기분 1~3인 날에도 고를 쪽지가 남는다 */
export const NOTE_RECENT_EXCLUDE = 7;

/** 예전에 사용자가 지어 준 캐릭터 이름의 최대 글자 수. 옛 프로필을 읽는 스키마만 쓴다. 코드 포인트 단위로 센다 */
export const PET_NAME_MAX = 10;

/** 마당에 놀러 오는 친구. 단골 차례도 이 순서로 돈다 */
export const FRIEND_IDS = ["soba", "pote", "yuzu"] as const satisfies readonly CharacterId[];

/** 시간대가 시작하는 시(기기 로컬 시각). 시작 시각을 포함하고 다음 시간대 시작 전까지다. 밤은 자정을 넘어 아침 전까지 이어진다 */
export const DAY_PART_START = { morning: 6, day: 11, evening: 17, night: 21 } as const;
/** 친구가 마당에 와 있는 시각. 아침이 시작할 때 오고 이 시가 되면 집에 간다 */
export const FRIEND_HOME_HOUR = 21;
/** 무료 사용자에게 친구가 처음 놀러 오는 날(후미와 만난 지 N일) */
export const FREE_FRIEND_DAYS = { 7: "soba", 30: "pote", 100: "yuzu" } as const;
/** 단골 마당에 셋이 모이는 날: 후미와 만난 지 이 수의 배수인 날 */
export const GATHERING_EVERY = 7;
/** 오늘 후미네 기록에 시각과 함께 남는 마당 일. 봉투는 기록에서 파생하므로 없다 */
export const YARD_LOG_KINDS = ["arrived", "friend", "pet", "welcome", "lightsOff", "sweep", "levelUp"] as const;
export type YardLogKind = (typeof YARD_LOG_KINDS)[number];
/** 후미와 만난 지 N일 중 기념하는 날 */
export const YARD_ANNIVERSARY_DAYS = [7, 30, 100] as const;
/** 시간대마다, 계절마다 후미가 거는 말의 수. 만난 지 N일로 하나를 고른다 */
export const YARD_TIME_LINES = 3;
/** 오늘 후미네 기록의 줄이 이보다 적으면 다음에 올 무료 친구로 채운다 */
export const YARD_LOG_MIN_ROWS = 3;

/** 후미 마음을 채우는 일과 그 점수. 같은 일은 하루에 한 번만 센다(쓰다듬기는 그날 처음 쓰다듬을 때) */
export const HEART_POINTS = { envelope: 2, pet: 1, lightsOff: 1, sweep: 1 } as const;
export type YardAction = keyof typeof HEART_POINTS;
export const YARD_ACTIONS = Object.keys(HEART_POINTS) as YardAction[];
/** 한 칸을 채우는 점수. 그날 점수가 이만큼 모이면 칸이 차고, 모자란 점수는 다음 날로 넘어가지 않는다 */
export const HEART_POINTS_PER_CELL = 3;
/** 하루에 찰 수 있는 칸 수. 넘친 점수는 버린다 */
export const HEART_CELLS_PER_DAY = 1;
/** 한 단계의 칸 수. 다 차면 단계가 오르고 단계는 내려가지 않는다 */
export const HEART_CELLS_PER_LEVEL = 5;
/**
 * 후미 마음 단계마다 열리는 행동과 그 단계(화면에 보이는 1부터의 단계). 열린 행동은 사라지지 않는다.
 * 고개 움직이기는 쓰다듬는 손 쪽으로 고개를 돌리기, 뒹굴기는 봉투를 보낸 아침, 애칭은 나를 부르는 이름, 마중은 봉투를 보내기 전 아침에 마당 문 앞에서 기다리기다
 */
export const YARD_BEHAVIOR_LEVEL = { headTurn: 2, roll: 3, nickname: 4, greet: 5 } as const;

/** 꾸미기 첫 벌. 자리마다 꾸미기 화면에 놓는 칸 순서다(없음 칸 다음). scarf는 노란 목도리다 */
export const HEAD_WEAR = ["hat", "beret", "nightcap", "pin", "ribbon"] as const;
export const NECK_WEAR = ["scarf", "greenScarf"] as const;
/** 마당 테마 첫 벌. 기본 마당은 테마가 없는 것이고, 꾸미기 화면 마당 탭의 칸 순서다(기본 마당 칸 다음) */
export const YARD_THEMES = ["snow", "blossom"] as const;
/** 계절 선물. 단골인 동안 그 달에 앱을 열면 한 벌이 온다. 겨울은 12월~2월이고 12월의 해로 한 겨울을 센다 */
export const SEASON_GIFTS = [{ season: "winter", months: [12, 1, 2], items: ["hat", "scarf", "snow"] }] as const;

/** 앱을 이만큼 이상 열지 않으면 찬 칸이 이만큼 흐려진다. 긴 쪽부터 본다 */
export const HEART_FADE_RULES = [
  { absentDays: 7, cells: 2 },
  { absentDays: 3, cells: 1 },
] as const;
/** 흐려진 칸은 모두 합쳐 이만큼을 넘지 않는다 */
export const HEART_FADED_MAX = 2;
/** 이만큼 이상 비우고 돌아오면 후미가 시무룩하다 */
export const SULKY_ABSENT_DAYS = 2;
/** 비운 날마다 하나씩 쌓이는 흔적의 최대 수 */
export const LEAVES_MAX = 5;
export const UNREAD_LETTERS_MAX = 3;
/** 후미가 나를 부르는 애칭의 저장 한도(UTF-16 단위). 화면은 10자까지 받고, 이모지처럼 두 단위인 글자도 들어가게 두 배로 둔다 */
export const NICKNAME_MAX_UNITS = 20;

/** 출시 첫날부터 평생 창립가를 여는 날 수. 기간은 늘리지 않는다 */
export const FOUNDING_DAYS = 14;
