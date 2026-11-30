import styles from "./TabHead.module.css";

/**
 * 오늘이 아닌 탭(돌아보기, 후미)의 맨 위 줄: 탭 이름 하나를 크게 둔다.
 * 오늘 화면의 TopBar처럼 위에 붙고 갈색 머리선으로 본문과 나눈다.
 */
export function TabHead({ title }: { title: string }) {
  return (
    <header className={styles.head}>
      <h1 className={styles.title}>{title}</h1>
    </header>
  );
}
