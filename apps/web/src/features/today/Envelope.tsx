/** 1년 배달에만 쓰는 봉투 그림. 봉인은 그날 기분 색이다 */
export function Envelope({ color, className }: { color: string; className?: string | undefined }) {
  return (
    <svg className={className} data-year-letter="" width="32" height="24" viewBox="0 0 32 24" aria-hidden="true">
      <rect x="1" y="1" width="30" height="22" fill="var(--color-bg)" stroke="var(--color-brown)" strokeWidth="1.2" />
      <path d="M1.5 1.5 L16 13 L30.5 1.5" fill="none" stroke="var(--color-brown)" strokeWidth="1.1" />
      <circle cx="16" cy="13" r="3.5" fill={color} stroke="var(--color-brown)" strokeWidth="0.8" />
    </svg>
  );
}
