import { describe, expect, it } from "vitest";
import { EXPRESSIONS, expressionFor, type ExpressionMoment } from "./expression";

const calm: ExpressionMoment = { picked: null, delivering: false, bigMilestone: false, hardDay: false, resting: false, sky: "day" };
const at = (over: Partial<ExpressionMoment>) => expressionFor({ ...calm, ...over });

describe("후미 표정 고르기", () => {
  it("AC-1 표정은 아홉 가지다", () => {
    expect(EXPRESSIONS).toEqual(["base", "hard", "meh", "okay", "good", "great", "reply", "rest", "sleep"]);
  });

  it("AC-2 평소에는 기본 얼굴이다", () => {
    expect(at({})).toBe("base");
  });

  it.each([
    [1, "hard"],
    [2, "meh"],
    [3, "okay"],
    [4, "good"],
    [5, "great"],
  ] as const)("AC-2 기분 %s 우표를 고르면 %s 얼굴이다", (picked, face) => {
    expect(at({ picked })).toBe(face);
  });

  it("AC-2 쪽지를 건넬 때는 답장 얼굴이다", () => {
    expect(at({ delivering: true })).toBe("reply");
  });

  it("AC-2 쉬기를 고른 날은 쉬는 날 얼굴이다", () => {
    expect(at({ resting: true })).toBe("rest");
  });

  it("AC-2 하늘이 밤이면 잠든 얼굴이다", () => {
    expect(at({ sky: "night" })).toBe("sleep");
  });

  it.each(["morning", "day", "dusk"] as const)("AC-2 %s 하늘에는 잠들지 않는다", (sky) => {
    expect(at({ sky })).toBe("base");
  });

  it("AC-2 큰 목표를 넘은 순간은 최고야 얼굴이다", () => {
    expect(at({ delivering: true, bigMilestone: true })).toBe("great");
  });

  it("AC-2 쪽지를 끈 사람도 큰 목표를 넘은 순간은 최고야 얼굴이다", () => {
    expect(at({ bigMilestone: true })).toBe("great");
  });

  describe("겹칠 때", () => {
    it("큰 목표가 답장보다 먼저다", () => {
      expect(at({ bigMilestone: true, delivering: true, picked: 3, sky: "night" })).toBe("great");
    });

    it("답장이 고른 기분보다 먼저다", () => {
      expect(at({ delivering: true, picked: 2 })).toBe("reply");
    });

    it("밤에 기분을 고르면 그 기분 얼굴이다", () => {
      expect(at({ picked: 4, sky: "night" })).toBe("good");
    });

    it("쉬는 날 밤에는 잠든 얼굴이다", () => {
      expect(at({ resting: true, sky: "night" })).toBe("sleep");
    });
  });

  describe("힘들어 날에는 웃지 않는다", () => {
    it("쪽지를 건넬 때 답장 얼굴 대신 힘들어 얼굴이다", () => {
      expect(at({ hardDay: true, delivering: true })).toBe("hard");
    });

    it("큰 목표를 넘어도 최고야 얼굴 대신 힘들어 얼굴이다", () => {
      expect(at({ hardDay: true, delivering: true, bigMilestone: true })).toBe("hard");
    });

    it("건넨 뒤에도 그날 내내 힘들어 얼굴로 곁에 있는다", () => {
      expect(at({ hardDay: true })).toBe("hard");
    });

    it("힘들어 날 밤에는 잠든 얼굴이다", () => {
      expect(at({ hardDay: true, sky: "night" })).toBe("sleep");
    });
  });
});
