"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode, type TouchEvent } from "react";
import { tapHaptic } from "@/platform/haptics";

/** 손가락이 누른 자리에서 이만큼(px) 넘게 움직이면 탭이 아니라 스크롤로 본다 */
export const TAP_SLOP = 10;

type Point = { x: number; y: number };

const toPoint = (t: { clientX: number; clientY: number } | undefined): Point | null => (t ? { x: t.clientX, y: t.clientY } : null);
const movedPast = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.y - from.y) > TAP_SLOP;

/**
 * 하단 내비의 탭 링크. 손가락 탭은 click을 기다리지 않고 그 주소로 옮긴다.
 * iOS Safari는 문서가 관성으로 스크롤되는 중의 첫 터치를 스크롤 멈춤에 쓰고 click을 만들지 않는다.
 * 그래서 손가락 하나로 눌러 거의 움직이지 않고 떼어지면 여기서 옮기고, touchend를 막아 브라우저가 click을 만들지 않게 해 한 번만 옮긴다.
 * 움직였거나 터치가 취소되면 아무것도 하지 않아 스크롤하려던 손가락이 걸쳐도 넘어가지 않는다.
 * 손가락 탭으로 다른 탭에 옮길 때는 앱에서 가벼운 햅틱을 함께 울린다(웹 빌드는 빈 모듈이라 울리지 않는다).
 * 지금 화면의 탭은 옮길 곳이 없어 링크 기본 동작에 맡긴다. 마우스와 키보드는 터치 이벤트가 없어 링크 기본 동작 그대로다.
 */
export function TabLink({ href, current, className, children }: { href: string; current: boolean; className?: string | undefined; children: ReactNode }) {
  const router = useRouter();
  const start = useRef<Point | null>(null);

  const onTouchStart = (e: TouchEvent) => {
    start.current = e.touches.length === 1 ? toPoint(e.touches[0]) : null;
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!start.current) return;
    const now = toPoint(e.touches[0]);
    const stoppedBeingTap = e.touches.length !== 1 || (now !== null && movedPast(start.current, now));
    if (stoppedBeingTap) start.current = null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = start.current;
    start.current = null;
    const end = toPoint(e.changedTouches[0]);
    const isTap = from !== null && end !== null && !movedPast(from, end);
    if (!isTap || current) return;
    e.preventDefault();
    tapHaptic();
    router.push(href);
  };
  const onTouchCancel = () => {
    start.current = null;
  };

  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={className}
      data-press
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
    >
      {children}
    </Link>
  );
}
