/** 100cm 아래는 cm, 그 위는 m(소수 둘째 자리까지). 단위 표기는 언어 규칙을 따른다 */
export function formatLength(cm: number, locale: string): string {
  const meters = cm >= 100;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: meters ? "meter" : "centimeter",
    maximumFractionDigits: meters ? 2 : 0,
  }).format(meters ? cm / 100 : cm);
}
