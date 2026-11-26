import { init } from "@sentry/nextjs";
import { SENTRY_OPTIONS } from "./options";

/** 서버에서 그리다 난 오류를 보낸다. instrumentation.ts의 register가 불러온다 */
init(SENTRY_OPTIONS);
