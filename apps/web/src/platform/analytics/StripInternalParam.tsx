"use client";

import { useEffect } from "react";
import { dropInternalParamAfterHydration } from "./thisDevice";

/** 모든 공개 화면에서 주소의 내 기기 값(?internal=1|0)을 기기에 반영하고 하이드레이션 뒤 주소에서 뗀다. 그리는 것은 없다 */
export function StripInternalParam() {
  useEffect(dropInternalParamAfterHydration, []);
  return null;
}
