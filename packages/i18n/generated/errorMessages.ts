// pnpm gen이 messages/*.json의 error 절에서 만든다. 손으로 고치지 않는다.
export const ERROR_MESSAGES = {
  "ko": {
    "title": "잠깐 문제가 생겼어요",
    "body": "기록은 이 기기에 그대로 있어요. 다시 시도해 주세요.",
    "retry": "다시 시도"
  },
  "en": {
    "title": "Something went wrong",
    "body": "Your records are still safe on this device. Please try again.",
    "retry": "Try again"
  },
  "ja": {
    "title": "問題が発生しました",
    "body": "記録はこの端末にそのまま残っています。もう一度お試しください。",
    "retry": "もう一度"
  }
} as const;
