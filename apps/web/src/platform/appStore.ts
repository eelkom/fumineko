/**
 * App Store의 앱 ID(숫자). 빌드할 때 `NEXT_PUBLIC_IOS_APP_ID`로 정해지고, 비어 있으면 앱 받기 길(버튼, 스마트 앱 배너)을 숨긴다
 */
export const iosAppId = (id: string | undefined = process.env.NEXT_PUBLIC_IOS_APP_ID): string | null => (id && /^\d+$/.test(id) ? id : null);

/** 앱의 App Store 주소. 앱 ID가 없으면 null이다 */
export const appStoreUrl = (id: string | null = iosAppId()): string | null => (id ? `https://apps.apple.com/app/id${id}` : null);
