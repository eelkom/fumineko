"use client";

import type { AppIconId } from "@fumineko/contracts";
import { useEffect, useState } from "react";
import { appIconBridge } from "@/platform/appIcon/appIconBridge";

/**
 * 지금 홈 화면 아이콘. 기기에 묻는 동안은 null이고, 묻지 못하면 기본으로 본다.
 * 두 번째 값은 바꾼 뒤 화면에 바로 반영할 때 쓴다(기기에 다시 묻지 않는다)
 */
export function useCurrentAppIcon(): [AppIconId | null, (icon: AppIconId) => void] {
  const [icon, setIcon] = useState<AppIconId | null>(null);
  useEffect(() => {
    let alive = true;
    const apply = (next: AppIconId) => {
      if (alive) setIcon(next);
    };
    appIconBridge.current().then(apply, () => apply("basic"));
    return () => {
      alive = false;
    };
  }, []);
  return [icon, setIcon];
}
