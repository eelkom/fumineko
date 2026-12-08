import { App } from "@capacitor/app";

/**
 * 다른 앱이나 위젯이 이 앱을 주소로 열 때마다 그 주소를 넘긴다. 돌려준 함수로 그만 듣는다.
 * 꺼져 있던 앱이 주소로 켜졌으면 플러그인이 그 주소를 들고 있다가 처음 듣는 자리에 넘긴다
 */
export function onAppUrlOpen(listener: (url: string) => void): () => void {
  const handle = App.addListener("appUrlOpen", ({ url }) => listener(url));
  return () => void handle.then((h) => h.remove());
}
