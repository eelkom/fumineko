import { notesEnabled } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { SettingsScreen } from "./SettingsScreen";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me/settings" }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** 묶음(region)마다 그 이름 */
const groupNames = () => screen.getAllByRole("region").map((region) => region.querySelector("h2")?.textContent);
/** 스위치마다 켜짐 값과 설명 */
const switchSummary = (root: HTMLElement) =>
  within(root)
    .getAllByRole("switch")
    .map((s) => [s.getAttribute("aria-checked"), document.getElementById(s.getAttribute("aria-describedby") ?? "")?.textContent]);

function renderSettings(repo = createMemoryRepository()) {
  const store = createAppStore(repo, clockAt(new Date(2026, 10, 24, 9)));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <SettingsScreen />
    </AppStoreProvider>,
  );
  return store;
}

describe("설정 화면", () => {
  it("AC-4 머리의 뒤로는 후미 탭으로 가고, 계정, 알림, 언어, 약관과 정책 묶음이 차례로 있다", async () => {
    renderSettings();
    expect(await screen.findByRole("heading", { level: 1, name: "설정" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "뒤로" }).getAttribute("href")).toBe("/ko/app/me");
    expect(groupNames()).toEqual(["계정", "알림", "언어", "개인정보", "약관과 정책"]);
  });

  it("이용 분석 AC-3 개인정보 묶음의 이용 분석은 기본 켜짐이고, 끄면 기기에 남아 다시 열어도 꺼져 있고 저장된 익명 식별자가 지워진다", async () => {
    localStorage.setItem("ph_phc_test_posthog", "{}");
    renderSettings();
    const privacy = await screen.findByRole("region", { name: "개인정보" });
    expect(switchSummary(privacy)).toEqual([["true", "어떻게 쓰이는지 익명으로 세어 서비스를 고치는 데 써요. 기록 내용은 보내지 않아요."]]);
    await userEvent.click(within(privacy).getByRole("switch", { name: "이용 분석" }));
    expect(within(privacy).getByRole("switch", { name: "이용 분석" }).getAttribute("aria-checked")).toBe("false");
    expect(localStorage.getItem("ph_phc_test_posthog")).toBeNull();
    cleanup();
    renderSettings();
    expect((await screen.findByRole("switch", { name: "이용 분석" })).getAttribute("aria-checked")).toBe("false");
    await userEvent.click(screen.getByRole("switch", { name: "이용 분석" }));
    expect(screen.getByRole("switch", { name: "이용 분석" }).getAttribute("aria-checked")).toBe("true");
  });

  it("AC-4 로그인을 쓸 수 없는 곳에서는 계정 묶음이 기록이 이 브라우저에만 있다고 알린다", async () => {
    renderSettings();
    expect(within(await screen.findByRole("region", { name: "계정" })).getByText(/이 브라우저에만 저장돼요/)).toBeTruthy();
  });

  it("AC-4 알림은 설명이 붙은 스위치 둘이고, 끄면 저장되어 다시 열어도 꺼져 있다", async () => {
    const repo = createMemoryRepository();
    const store = renderSettings(repo);
    const notices = await screen.findByRole("region", { name: "알림" });
    expect(switchSummary(notices)).toEqual([
      ["true", "기록하면 쪽지가 한 장 와요. 꺼도 기록과 마디는 그대로예요."],
      ["true", "하루 한 번 우체통에 골목 이야기가 와요. 읽어도 마디는 그대로예요."],
    ]);
    await userEvent.click(within(notices).getByRole("switch", { name: "오늘의 쪽지 받기" }));
    await waitFor(() => expect(notesEnabled(store.getState().profiles)).toBe(false));
    expect(within(notices).getByRole("switch", { name: "오늘의 쪽지 받기" }).getAttribute("aria-checked")).toBe("false");
    cleanup();
    renderSettings(repo);
    expect((await screen.findByRole("switch", { name: "오늘의 쪽지 받기" })).getAttribute("aria-checked")).toBe("false");
  });

  it("AC-4 AC-5 언어 줄은 지금 언어를 보이고 누르면 언어 시트가 열린다", async () => {
    renderSettings();
    const language = await screen.findByRole("region", { name: "언어" });
    await userEvent.click(within(language).getByRole("button", { name: "언어 한국어" }));
    expect(within(await screen.findByRole("dialog", { name: "언어" })).getByRole("link", { name: "English" }).getAttribute("href")).toBe("/en/app/me/settings?remember");
  });
});
