import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { YardStage } from "./YardStage";

afterEach(cleanup);

const NOW = new Date(2026, 11, 9, 22, 10);
type Props = Partial<Parameters<typeof YardStage>[0]>;

function renderStage(props: Props = {}) {
  renderWithIntl(<YardStage now={NOW} speech="볕이 좋다." asleep={false} sulky={false} leaves={0} visitor={null} todayMood={5} friendLine={() => "나 여기 좀 더 있을래."} {...props} />);
}

describe("후미네 마당 무대", () => {
  it("AC-1 후미를 누르면 그날 기분 표정을 잠깐 짓는다", async () => {
    renderStage({ sulky: true });
    const fumi = screen.getByRole("button", { name: "후미" });
    expect(fumi.getAttribute("data-face")).toBe("meh");
    await userEvent.click(fumi);
    expect(fumi.getAttribute("data-face")).toBe("great");
  });

  it("AC-2 불을 끈 밤에는 후미가 자고 후미네 집 창만 꺼진다", async () => {
    renderStage({ asleep: true });
    const fumi = screen.getByRole("button", { name: "후미" });
    expect(fumi.getAttribute("data-face")).toBe("sleep");
    // 자는 후미를 누르면 깨지 않고 뒤척이기만 한다
    await userEvent.click(fumi);
    expect(fumi.getAttribute("data-face")).toBe("sleep");
    expect(fumi.hasAttribute("data-stir")).toBe(true);
    const windows = document.querySelectorAll("[data-part='home-window']");
    expect(windows).toHaveLength(1);
    expect(windows[0]?.getAttribute("data-window")).toBe("dark");
  });

  it("AC-3 비운 날 하루에 낙엽 다섯 잎씩 쌓이고, 사흘이면 시안의 열네 잎이 다 쌓인다", async () => {
    renderStage({ leaves: 1 });
    expect(document.querySelectorAll("[data-part='leaf']")).toHaveLength(5);
    cleanup();
    renderStage({ leaves: 4 });
    expect(document.querySelectorAll("[data-part='leaf']")).toHaveLength(14);
  });

  it("AC-6 와 있는 친구를 누르면 손글씨로 한마디 한다", async () => {
    renderStage({ visitor: "soba" });
    expect(screen.queryByText("나 여기 좀 더 있을래.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "소바" }));
    expect(screen.getByText("나 여기 좀 더 있을래.")).toBeTruthy();
  });
});
