import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

/**
 * 봉투를 보내 허리가 한 마디 자란 순간의 햅틱. 앱(네이티브)에서만 한 번 울리고 기다리지 않는다.
 * 기기 설정에서 시스템 햅틱을 끄면 iOS가 울리지 않는다.
 * 울리지 못해도 기록과 화면 반응이 먼저라 던지지 않고, 손맛만 빠지는 일이라 오류로 알리지 않는다
 */
export function growthHaptic(): void {
  try {
    if (!Capacitor.isNativePlatform()) return;
    Haptics.impact({ style: ImpactStyle.Medium }).catch(() => undefined);
  } catch {
    // 플러그인이 없는 묶음에서 부른 경우도 화면 반응은 그대로 둔다
  }
}

/** 후미를 쓰다듬는 순간의 가벼운 햅틱. 앱(네이티브)에서만 울리고, 울리지 못해도 화면 반응은 그대로다 */
export function petHaptic(): void {
  try {
    if (!Capacitor.isNativePlatform()) return;
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
  } catch {
    // 플러그인이 없는 묶음에서 부른 경우도 화면 반응은 그대로 둔다
  }
}
