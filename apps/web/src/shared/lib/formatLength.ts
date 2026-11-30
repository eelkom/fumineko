const unit = (value: number, kind: "meter" | "centimeter", locale: string) =>
  new Intl.NumberFormat(locale, { style: "unit", unit: kind, maximumFractionDigits: 0 }).format(value);

/** 100cm 아래는 cm, 그 위는 m와 남은 cm로 나눠 쓴다(1m 20cm). 단위 표기는 언어 규칙을 따른다 */
export function formatLength(cm: number, locale: string): string {
  if (cm < 100) return unit(cm, "centimeter", locale);
  const rest = cm % 100;
  const meters = unit(Math.floor(cm / 100), "meter", locale);
  return rest ? `${meters} ${unit(rest, "centimeter", locale)}` : meters;
}
