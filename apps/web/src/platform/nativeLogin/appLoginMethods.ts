import { onAndroidApp } from "@/platform/shell";
import type { LoginMethod } from "@/platform/supabase/types";

/**
 * 이 기기의 앱에서 쓸 수 있는 로그인 수단. 로그인 창에 놓는 순서다.
 * iOS는 Apple을 Google보다 덜 눈에 띄게 두지 않으려고 먼저 둔다. Android에는 Apple 로그인이 없다
 */
export const appLoginMethods = (): readonly LoginMethod[] => (onAndroidApp() ? ["google"] : ["apple", "google"]);
