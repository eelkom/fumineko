import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { recall } from "./deviceMemory";
import { RememberAppLocale } from "./RememberAppLocale";

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("앱에서 고른 언어", () => {
  it("AC-3 언어 메뉴로 온 주소면 그 언어를 남기고 표시를 뗀다", () => {
    window.history.replaceState(null, "", "/ja/app/me/settings/?remember");
    render(<RememberAppLocale lang="ja" />);
    expect(recall("locale")).toBe("ja");
    expect(window.location.pathname + window.location.search).toBe("/ja/app/me/settings/");
  });

  it("AC-3 언어 메뉴로 오지 않았으면 남기지 않는다(기기 언어를 따라간다)", () => {
    window.history.replaceState(null, "", "/en/app/");
    render(<RememberAppLocale lang="en" />);
    expect(recall("locale")).toBeNull();
  });
});
