import en from "../messages/en.json" with { type: "json" };
import ja from "../messages/ja.json" with { type: "json" };
import ko from "../messages/ko.json" with { type: "json" };
import type { Messages } from "./index";
import type { Locale } from "./locales";

/** Node가 바로 불러오는 문구 입구(Playwright 같은 번들러 밖 스크립트). Node는 JSON에 import 속성이 있어야 한다. index.ts와 나뉜 이유는 그 파일 머리 주석에 있다 */
export const messages: Record<Locale, Messages> = { ko, en, ja };
