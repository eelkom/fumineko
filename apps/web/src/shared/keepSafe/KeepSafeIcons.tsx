import styles from "./KeepSafe.module.css";

/** 홈 화면에 두는 방법 단계 글 사이에 끼우는 브라우저 버튼 그림 */
export const ShareIcon = () => (
  <svg className={styles.icon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 V15 M7.5 7.5 L12 3 L16.5 7.5" />
    <path d="M8 11 H5.5 V21 H18.5 V11 H16" />
  </svg>
);
export const AddIcon = () => (
  <svg className={styles.icon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" />
    <path d="M12 8 V16 M8 12 H16" />
  </svg>
);
export const MenuIcon = () => (
  <svg className={styles.icon} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);
