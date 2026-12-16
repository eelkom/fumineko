// @vitest-environment node
import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";

const build = vi.hoisted(() => ({ app: false }));
vi.mock("@/platform/buildTarget", () => ({
  get isAppBuild() {
    return build.app;
  },
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, setRequestLocale: () => undefined }));

import { LegalDocument } from "./LegalDocument";

/** 서버 컴포넌트를 그려 받은 HTML */
async function html(app: boolean, doc: "terms" | "privacy" | "account-delete" | "tokushoho") {
  build.app = app;
  const stream = await renderToReadableStream(<LegalDocument doc={doc} params={Promise.resolve({ lang: "ko" })} />);
  await stream.allReady;
  return new Response(stream).text();
}

it("운영자 정보 AC-1 앱 빌드의 이용약관에는 운영자 정보가 있다", async () => {
  const terms = await html(true, "terms");
  expect(terms).toContain("운영자 정보");
  expect(terms).toContain("656-09-03142");
});

it("운영자 정보 AC-3 웹 빌드의 모든 문서와 앱 빌드의 이용약관 밖 문서에는 없다", async () => {
  for (const [app, doc] of [[false, "terms"], [false, "privacy"], [false, "account-delete"], [false, "tokushoho"], [true, "privacy"], [true, "account-delete"], [true, "tokushoho"]] as const) {
    const text = await html(app, doc);
    expect(text).toContain("contact@fumineko.com");
    expect(text, `${app ? "앱" : "웹"} ${doc}`).not.toContain("656-09-03142");
  }
});
