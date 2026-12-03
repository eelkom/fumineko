import { messages } from "@fumineko/i18n";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_ICONS, APPLE_TOUCH_ICON, FAVICON } from "./appIcons";
import { manifestFor } from "./manifest";

describe("언어별 매니페스트", () => {
  it.each(["ko", "en", "ja"] as const)("%s는 그 언어 이름과 웹 앱 주소로 열고, id와 scope는 세 언어가 같다", (lang) => {
    const m = manifestFor(lang);
    expect(m).toMatchObject({ lang, name: messages[lang].meta.name, start_url: `/${lang}/app`, id: "/app", scope: "/" });
  });
});

/** PNG 머리(IHDR)에서 픽셀 폭과 높이를 읽는다. PNG가 아니면 던진다 */
function readPngSize(publicPath: string) {
  const buf = readFileSync(join(__dirname, "../../public", publicPath));
  if (buf.subarray(1, 4).toString() !== "PNG") throw new Error(`${publicPath}는 PNG가 아니다`);
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

describe("앱 아이콘", () => {
  it("매니페스트는 192, 512 PNG와 maskable 512 PNG를 쓰고, 선언한 픽셀 크기와 실제 PNG 해상도가 같다", () => {
    expect(manifestFor("ko").icons).toEqual(APP_ICONS);
    expect(APP_ICONS.map((i) => i.purpose)).toEqual(["any", "any", "maskable"]);
    expect(APP_ICONS.map((i) => i.sizes)).toEqual(["192x192", "512x512", "512x512"]);
    for (const icon of APP_ICONS) expect(readPngSize(icon.src)).toBe(icon.sizes);
  });

  it("iPhone 홈 화면 아이콘은 iOS가 먼저 찾는 주소의 180px PNG다", () => {
    expect(APPLE_TOUCH_ICON).toBe("/apple-touch-icon.png");
    expect(readPngSize(APPLE_TOUCH_ICON)).toBe("180x180");
  });

  it("브라우저 탭 아이콘은 매니페스트의 192px 아이콘과 같은 파일이다", () => {
    expect(APP_ICONS).toContainEqual(expect.objectContaining({ src: FAVICON.url, sizes: FAVICON.sizes }));
  });
});
