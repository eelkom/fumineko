import { ColorMood4 } from "@fumineko/tokens";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import type { YardCardContent } from "./drawYardCard";
import YardShareSheet from "./YardShareSheet";

const made = vi.hoisted(() => ({ cards: [] as YardCardContent[], stageFails: false }));
vi.mock("./drawYardCard", async (original) => ({
  ...(await original<typeof import("./drawYardCard")>()),
  drawYardCard: (_ctx: unknown, content: YardCardContent) => {
    made.cards.push(content);
    return { fits: true };
  },
}));
vi.mock("./stageImage", () => ({
  stageImage: () => (made.stageFails ? Promise.reject(new Error("decode")) : Promise.resolve({ name: "stage" })),
}));

beforeEach(() => {
  made.cards = [];
  made.stageFails = false;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["png"], { type: "image/png" })));
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: () => Promise.resolve([]), ready: Promise.resolve() } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const lastCard = () => made.cards.at(-1);
function open({ todayLine = null as string | null, mood = 4 as 4 | null } = {}) {
  const onClose = vi.fn();
  renderWithIntl(<YardShareSheet art={<section />} stampFace="soba" mood={mood} todayLine={todayLine} today="2026-12-14" onClose={onClose} />);
  return onClose;
}

describe("마당 찍기 창", () => {
  it("AC-1 공유 창 틀에 비율 칸, 메시지 칸, 이미지 저장이 있고 오늘 날짜 파일로 저장한다", async () => {
    open();
    const sheet = await screen.findByRole("dialog", { name: "마당 찍기" });
    const ratio = within(sheet).getByRole("radiogroup", { name: "카드 비율" });
    expect((within(ratio).getByRole("radio", { name: "스토리 9:16" }) as HTMLInputElement).checked).toBe(true);
    const save = await within(sheet).findByRole("link", { name: "이미지 저장" });
    expect(save.getAttribute("download")).toBe("fumineko-yard-2026-12-14.png");
    await userEvent.click(within(ratio).getByRole("radio", { name: "피드 3:4" }));
    await waitFor(() => expect(lastCard()?.ratio).toBe("feed"));
  });

  it("AC-2 카드에 오늘 소인, 마당 이름, 앱 이름, 기분 색 우표를 넣는다", async () => {
    open();
    await waitFor(() => expect(lastCard()).toBeDefined());
    expect(lastCard()).toMatchObject({ postmark: { office: "후미 우체국", date: "2026.12.14" }, title: "후미네 마당", appName: "후미냥", stampColor: ColorMood4, stage: { name: "stage" } });
  });

  it("AC-2 기분이 없으면 우표 바탕을 정하지 않는다(흰색)", async () => {
    open({ mood: null });
    await waitFor(() => expect(lastCard()).toBeDefined());
    expect(lastCard()?.stampColor).toBeUndefined();
  });

  it("AC-3 메시지 기본값은 오늘 날짜 줄이고, 30자를 넘겨 쓰지 못하며, 비우면 빈 메시지로 그린다", async () => {
    open();
    const field = (await screen.findByLabelText("메시지 한 줄")) as HTMLInputElement;
    expect(field.value).toBe("12월 14일 월요일");
    await waitFor(() => expect(lastCard()?.message).toBe("12월 14일 월요일"));
    await userEvent.clear(field);
    await waitFor(() => expect(lastCard()?.message).toBe(""));
    await userEvent.type(field, "가".repeat(31));
    expect(field.value).toBe("가".repeat(30));
  });

  it("AC-3 입력기가 글자를 짓는 동안은 자르지 않고, 다 지으면 30자로 자른다", async () => {
    open();
    const field = (await screen.findByLabelText("메시지 한 줄")) as HTMLInputElement;
    fireEvent.input(field, { target: { value: "가".repeat(31) }, isComposing: true });
    expect(field.value).toBe("가".repeat(31));
    fireEvent.compositionEnd(field);
    expect(field.value).toBe("가".repeat(30));
  });

  it("AC-3 오늘 한 줄이 없으면 불러오기가 없고, 있으면 눌러야만 메시지가 그 한 줄로 바뀐다", async () => {
    open();
    await screen.findByLabelText("메시지 한 줄");
    expect(screen.queryByRole("button", { name: "오늘 한 줄 불러오기" })).toBeNull();
    cleanup();
    open({ todayLine: "포테가 놀러 와서 하루가 짧았다." });
    const field = (await screen.findByLabelText("메시지 한 줄")) as HTMLInputElement;
    expect(field.value).toBe("12월 14일 월요일");
    await userEvent.click(screen.getByRole("button", { name: "오늘 한 줄 불러오기" }));
    expect(field.value).toBe("포테가 놀러 와서 하루가 짧았다.");
    await waitFor(() => expect(lastCard()?.message).toBe("포테가 놀러 와서 하루가 짧았다."));
  });

  it("AC-3 창을 닫았다 열면 고친 메시지는 남지 않고 다시 날짜 줄이다", async () => {
    open();
    const field = (await screen.findByLabelText("메시지 한 줄")) as HTMLInputElement;
    await userEvent.clear(field);
    await userEvent.type(field, "비밀");
    cleanup();
    open();
    expect(((await screen.findByLabelText("메시지 한 줄")) as HTMLInputElement).value).toBe("12월 14일 월요일");
    expect(localStorage.length).toBe(0);
  });

  it("AC-4 마당 그림을 옮기지 못하면 저장 버튼 대신 까닭을 한 줄 알린다", async () => {
    made.stageFails = true;
    open();
    expect((await screen.findByRole("alert")).textContent).toBe("카드를 만들지 못했어요. 다시 열어 주세요.");
    expect(screen.queryByRole("link", { name: "이미지 저장" })).toBeNull();
    expect(screen.queryByRole("button", { name: "이미지 저장" })).toBeNull();
  });
});
