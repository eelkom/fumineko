/** 링크의 transitionTypes에 넣는 화면 전환 종류. 어떤 모션으로 옮길지는 shared/ui/ScreenTransition이 고른다 */
export const SCREEN_MOTION = {
  /** 하단 내비 탭 사이 */
  tab: "screen-tab",
  /** 탭에서 화면 이동으로 여는 화면으로(설정, 목록) */
  push: "screen-push",
  /** 그 화면에서 뒤로 */
  back: "screen-back",
} as const;

/** 링크의 transitionTypes에 그대로 넘기는 목록. 그릴 때마다 새 배열을 만들지 않도록 여기 한 번 둔다 */
export const SCREEN_LINK: Record<keyof typeof SCREEN_MOTION, string[]> = {
  tab: [SCREEN_MOTION.tab],
  push: [SCREEN_MOTION.push],
  back: [SCREEN_MOTION.back],
};
