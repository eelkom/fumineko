import { isAppBuild } from "@/platform/buildTarget";
import type { SupabaseConfig } from "./config";
import type { SupabaseServices } from "./types";

/**
 * Supabase 서비스를 불러온다. 앱 빌드는 네이티브 로그인 시트를 함께 붙이고, 웹 빌드는 붙이지 않는다.
 * isAppBuild가 빌드 때 값이라 웹 번들에는 네이티브 로그인 코드가 실리지 않는다
 */
export async function loadSupabaseServices(config: SupabaseConfig): Promise<SupabaseServices> {
  const [{ createSupabaseServices }, native] = await Promise.all([
    import("./client"),
    isAppBuild ? import("@/platform/nativeLogin/capgo").then((m) => m.createNativeLogin()) : undefined,
  ]);
  return createSupabaseServices(config, native);
}
