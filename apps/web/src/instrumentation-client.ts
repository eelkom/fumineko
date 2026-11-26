import { startErrorReporting } from "@/platform/sentry/start";

// 하이드레이션 전에 돈다. Sentry SDK 자체는 페이지를 다 받은 뒤 따로 불러온다
startErrorReporting();
