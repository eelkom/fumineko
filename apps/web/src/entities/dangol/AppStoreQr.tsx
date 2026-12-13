import { encode } from "uqr";

/** App Store 주소의 QR 코드. 칸마다 사각형 하나를 이어 그린 경로 하나이고 가장자리 여백(quiet zone)은 표준대로 4칸이다 */
export function AppStoreQr({ url, label }: { url: string; label: string }) {
  const { size, data } = encode(url, { border: 4 });
  const d = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <svg role="img" aria-label={label} width="120" height="120" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="var(--color-stage)" />
      <path d={d} fill="var(--color-brown)" />
    </svg>
  );
}
