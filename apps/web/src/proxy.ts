import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/** 언어가 없는 주소(`/`, `/app`)를 기본 언어 경로로 보낸다. */
export default createMiddleware(routing);

export const config = { matcher: ["/((?!_next|_vercel|.*\\..*).*)"] };
