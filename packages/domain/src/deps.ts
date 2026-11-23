/** 바깥 세계를 순수 함수에 주입한다. 테스트는 고정된 값을, 앱은 실제 시계와 난수를 넣는다. */
export interface DomainDeps {
  now: () => Date;
  /** [0, 1) */
  random: () => number;
  /** UUID v4 문자열 */
  uuid: () => string;
}
