"use client";

import { useCharacterName } from "@/entities/pet/useCharacterName";
import { LazyHomeScreenSheet } from "@/shared/keepSafe/LazyHomeScreenSheet";
import type { StartLogin } from "@/store/useStartLogin";
import { LazyLoginMethodDialog } from "./LazyLoginMethodDialog";

/** 로그인 버튼이 연 창을 그린다. 로그인 버튼이 있는 화면은 `useStartLogin`의 결과를 그대로 넘긴다 */
export function LoginSheetHost({ login }: { login: StartLogin }) {
  const name = useCharacterName();
  if (login.sheet === "chooser") return <LazyLoginMethodDialog screen={login.screen} onClose={login.closeSheet} />;
  if (login.sheet === "inApp") return <LazyHomeScreenSheet initial="inApp" name={name} onClose={login.closeSheet} onLoginHere={login.continueHere} />;
  return null;
}
