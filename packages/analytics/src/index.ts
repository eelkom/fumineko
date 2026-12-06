/** 분석 이벤트의 정본. 앱은 이 표와 track으로만 이벤트를 남긴다 */
export { entryCreatedProps, milestonesReachedProps } from "./activation";
export { CHANNELS, CREATIVES, EVENTS, FIRST_PAGES, FIRST_TOUCH, NAVIGATION_TYPES, type AnalyticsEvent, type EventMap, type EventName, type FirstTouch } from "./events";
export { createTracker, parseFirstTouch, sanitize, type Sink, type Tracker, type TrackerOptions } from "./tracker";
