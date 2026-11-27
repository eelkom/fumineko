/** 지난달, 지난주, 다음 주 화살표. 확정 시안의 선 화살표다 */
export function Chevron({ to }: { to: "prev" | "next" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path d={to === "prev" ? "M12.5 4 L6.5 10 L12.5 16" : "M7.5 4 L13.5 10 L7.5 16"} fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
