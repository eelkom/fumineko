import { MILESTONES } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { StageCaption, type TodayChange } from "./StageCaption";

afterEach(cleanup);

const pencil = MILESTONES.find((m) => m.id === "pencil")!;
const sentence = (change: TodayChange) => {
  renderWithIntl(<StageCaption length="허리 10cm" burst={null} change={change} />);
  return screen.getByText("허리 10cm").closest("p")?.lastElementChild?.textContent;
};

describe("무대 캡션의 오늘 변화 문장", () => {
  it("AC-2 작은 목표를 넘은 기록 직후에는 그 사물만큼 길어졌다고 알린다", () => {
    expect(sentence({ kind: "milestone", milestone: pencil })).toBe("연필만큼 길어졌어요");
  });
  it("AC-2 보내기 전, 보낸 뒤, 쉬는 날은 길이를 다시 말하지 않는 한 줄이다", () => {
    expect(sentence({ kind: "before" })).toBe("우표 하나에 한 마디");
    cleanup();
    expect(sentence({ kind: "after" })).toBe("오늘 한 마디 자랐어요");
    cleanup();
    expect(sentence({ kind: "rest" })).toBe("오늘은 쉬어 가요");
  });
});
