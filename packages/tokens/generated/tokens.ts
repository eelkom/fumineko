/**
 * 생성 파일. packages/tokens/src/tokens.json을 고치고 pnpm gen을 다시 돌린다.
 */

export const ColorBg = "#fcfaf6"; // 화면 바탕 종이색
export const ColorSurround = "#efeeea"; // 넓은 화면에서 한 단 화면 바깥
export const ColorLine = "#e6e6e6"; // 헤어라인
export const ColorInk = "#111111";
export const ColorInk2 = "#555555";
export const ColorInk3 = "#6e6e6e"; // 종이색 바탕 4.9:1, 크림 위 4.7:1
export const ColorInkWarm = "#6b5e55"; // 홈 화면 위젯의 부제, 요일, 편지 날짜. 종이색 바탕 6.0:1
export const ColorPrimary = "#3a1d0e"; // 면과 선: 주 버튼, 머리선, 고른 밑줄, 테두리 버튼, 스위치, 내비 지금 탭
export const ColorPrimaryInk = "#fcfaf6"; // 갈색 면 위 글자
export const ColorMood1 = "#a9a5c2"; // 힘들어. 회색이 아니라 라벤더라 색이 빠진 날로 읽히지 않는다
export const ColorMood2 = "#9cc3dc"; // 별로야
export const ColorMood3 = "#9acfae"; // 그럭저럭
export const ColorMood4 = "#f3cd6a"; // 좋아
export const ColorMood5 = "#f1a19a"; // 최고야
export const ColorFocus = "#4a6c8c";
export const ColorCream = "#f7f4ef"; // 쪽지와 회상 카드, 달력 담장 바탕
export const ColorRest = "#eae3d9"; // 월간 담장의 오늘 기록 전 봉인
export const ColorRestStamp = "#cdbda4"; // 쉼 우표 바탕(오트밀). 흰 초승달 하나
export const ColorGift = "#d3b08a"; // 선물 우표 크래프트색. 흰 선 리본
export const ColorStampMark = "#ffffff"; // 우표 안쪽 무늬와 후미 허리 띠 우표의 톱니
export const ColorStampEmptyGround = "#ffffff"; // 빈 우표 틀 바탕
export const ColorStampEmptyEdge = "#b8ab9c"; // 빈 우표 틀(오지 않은 날, 기록 전 오늘)의 가장자리 톱니
export const ColorStampEmptyDash = "#d6ccbf"; // 빈 우표 틀 안쪽 점선 네모
export const ColorFold = "#d9d3c8"; // 크림 위 접힘선
export const ColorStage = "#ffffff"; // 무대 안 흰 종이(오늘 화면과 같이 놀기 무대)
export const ColorFlatShadow = "#e8dfd1"; // 무대 그림의 흐림 없는 납작한 그림자. 우체통, 말풍선, 해에만
export const ColorLeaf1 = "#e2a15b"; // 후미네 마당 낙엽(비운 흔적) 귤빛
export const ColorLeaf2 = "#d9814e"; // 후미네 마당 낙엽 붉은 갈빛
export const ColorLeaf3 = "#e8c26a"; // 후미네 마당 낙엽 노란빛
export const ColorYardToneWinter = "#a8d2ec"; // 눈 오는 마당 위젯의 캡션 우표(겨울 앱 아이콘 색)
export const ColorYardToneNight = "#7c8fc2"; // 밤 마당 위젯의 캡션 우표(밤 앱 아이콘 색)
export const ColorYardToneBlossom = "#f7c3d0"; // 벚꽃 마당 위젯의 캡션 우표(벚꽃 핀 색)
export const ColorPostmark = "#6e4f45"; // 마당 위젯 날짜 소인의 원과 글자
export const ColorBrown = "#3a1d0e"; // 후미 선, 월간 담장 선, 지나온 길 땅 선과 사물 선
export const ColorCollar = "#d9534a"; // 편지 시트의 붉은 도장
export const ColorWallInk = "#5a524a"; // 월간 담장 선 아래 요일 글자. 화면 바탕 위
export const ColorWallFlower = "#e6ddcf"; // 월간 공유 카드에서 우표 없는 날 칸의 옅은 테두리
export const ColorCanvas = "#a9c9ae";
export const ColorCanvasD = "#94b89a";
export const ColorCanvasMark = "#86ab8d"; // 무대 땅의 풀 점선
export const ColorShadow = "#191f2814";
export const ColorDotRing = "#00000026"; // 기분 점과 봉인 점의 얇은 테두리
export const ColorScrim = "#11111173"; // 축하 창 같은 대화상자 뒤를 가리는 막
export const FontFamilyBrand = [
  "Inter Tight",
  "Noto Sans KR",
  "system-ui",
  "sans-serif",
]; // 워드마크
export const FontFamilyBody = [
  "Noto Sans KR",
  "Apple SD Gothic Neo",
  "Malgun Gothic",
  "system-ui",
  "sans-serif",
];
export const FontFamilyLatin = [
  "Inter Tight",
  "Noto Sans KR",
  "system-ui",
  "sans-serif",
]; // 숫자·라벨·워드마크. 한글은 Noto Sans KR로 이어진다
export const FontFamilyHand = [
  "Gaegu",
  "Noto Sans KR",
  "system-ui",
  "sans-serif",
]; // 후미의 말(답장, 서명, 말풍선)에만 쓰는 손글씨. 한국어와 영어
export const FontFamilyHandJa = [
  "Hachi Maru Pop",
  "Noto Sans JP",
  "system-ui",
  "sans-serif",
]; // 일본어 손글씨. 일본어 화면에서는 hand 대신 이것을 쓴다
export const FontSizeEyebrow = "11px"; // 가장 작은 글자. 이보다 작게 쓰지 않는다
export const FontSizeCaption = "12px";
export const FontSizeLabel = "13px";
export const FontSizeChip = "14px"; // 질문 칩
export const FontSizeBody = "15px";
export const FontSizeQuestion = "17px"; // 오늘 화면 질문, 7일 줄 날짜
export const FontSizeNote = "20px"; // 펼친 쪽지 글
export const FontSizeSheetTitle = "20px"; // 시트 제목
export const FontSizeRecall = "16px"; // 돌아보기에서 다시 읽는 쪽지 글
export const FontSizeOffer = "22px"; // 그날만 쓰는 권유 문구를 단 결제 화면 제목
export const FontSizeTitle = "26px";
export const FontSizeStat = "28px";
export const FontTrackingLabel = "0.16em";
export const FontTrackingDay = "0.14em";
export const Space1 = "4px";
export const Space2 = "8px";
export const Space3 = "12px";
export const Space4 = "16px";
export const Space5 = "20px";
export const Space6 = "24px";
export const Space8 = "32px";
export const Space12 = "48px";
export const SpaceColumn = "420px"; // 한 단 화면의 최대 폭. 폭 520 전의 화면에서는 globals.css가 풀어 화면을 가득 채운다
export const SizeTap = "44px"; // 누르는 곳의 최소 크기
export const SizeButton = "52px"; // 주 버튼 높이
export const SizeSwitchWidth = "40px"; // 켜고 끄는 단추 폭
export const SizeSwitchHeight = "22px"; // 켜고 끄는 단추 높이
export const RadiusControl = "0px"; // 버튼과 누르는 칸. 종이처럼 각진 모서리
export const RadiusCard = "0px"; // 쪽지 카드와 고른 날 카드. 각진 모서리
export const RadiusFrame = "0px"; // 무대 액자. 각진 모서리
export const RadiusPill = "99px";
export const RadiusBubble = "18px"; // 후미의 말풍선
export const RadiusAppIcon = "16px"; // 앱 아이콘 화면의 72px 아이콘 그림. 홈 화면 아이콘 모서리를 줄인 것
export const HairlineWidth = "1px";
export const MotionDurationInstant = { value: 100, unit: "ms" }; // 누르는 순간 줄어듦
export const MotionDurationFace = { value: 120, unit: "ms" }; // 후미 표정이 바뀌는 시간
export const MotionDurationFast = { value: 200, unit: "ms" }; // 페이드, 스위치, 시트 닫기
export const MotionDurationSheet = { value: 360, unit: "ms" }; // 시트 올라오기
export const MotionDurationBump = { value: 500, unit: "ms" }; // 새 마디 자람
export const MotionDurationProgress = { value: 800, unit: "ms" }; // 허리 숫자 오름
export const MotionEasingSpring = [0.3, 1.7, 0.5, 1]; // 후미가 기뻐 작게 뛰기
export const MotionEasingSoftSpring = [0.3, 1.3, 0.5, 1]; // 진행 막대처럼 살짝 넘쳤다 돌아오는 움직임
export const MotionEasingDecel = [0.22, 1, 0.36, 1]; // 기본 감속. 쪽지가 내려오고 펴질 때
export const MotionEasingSettle = [0.34, 1.12, 0.64, 1]; // 내려앉기. 5%를 넘겨 튀지 않는다
export const MotionEasingAccel = [0.4, 0, 1, 1]; // 나가기(시트 닫기)
export const MotionDistanceRise = "8px"; // 들어올 때 아래에서 올라오는 거리
export const MotionPressScale = 0.97; // 누르는 동안 줄어드는 크기
export const MotionPressStamp = 0.94; // 기분 우표를 누르는 동안 줄어드는 크기
export const MotionPressDim = 0.7; // 동작 줄이기에서 크기 대신 낮추는 불투명도
