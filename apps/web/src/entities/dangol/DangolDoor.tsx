"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { billing } from "@/platform/billing/service";
import { LazyDangolSheet } from "./LazyDangolSheet";
import type { PaywallIntro } from "./Paywall";
import type { Purchased } from "./paywallModel";

const LazyPaywall = dynamic(() => import("./Paywall").then((m) => m.Paywall), { ssr: false });
const LazyWelcome = dynamic(() => import("./Welcome").then((m) => m.Welcome), { ssr: false });

/**
 * 단골 입구가 여는 창. 결제할 수 있는 앱은 단골 결제 화면을, 결제가 끝나면 "단골이 되었어요" 창을 연다.
 * 결제가 없는 웹과 앱 묶음은 "단골은 앱에서 열려요" 시트를 연다. 결제 화면은 열 때 불러온다. intro는 결제 화면의 머리말이다.
 */
export function DangolDoor({ intro = "default", onClose }: { intro?: PaywallIntro; onClose: () => void }) {
  const [done, setDone] = useState<Purchased | null>(null);
  if (!billing.available) return <LazyDangolSheet onClose={onClose} />;
  if (done) return <LazyWelcome done={done} onClose={onClose} />;
  return <LazyPaywall intro={intro} onClose={onClose} onPurchased={setDone} />;
}
