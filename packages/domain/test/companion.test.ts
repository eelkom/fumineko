import { describe, expect, it } from "vitest";
import { chooseCharacter, currentCompanion, namePet, petName } from "../src";

const deps = { now: () => new Date("2026-11-28T12:00:00.000Z") };

describe("짝꿍", () => {
  it("짝꿍을 고르지 않았거나 후미를 골랐으면 짝꿍이 없다", () => {
    expect(currentCompanion([])).toBeNull();
    expect(currentCompanion([chooseCharacter(undefined, "fumi", deps)])).toBeNull();
  });

  it("친구를 골랐으면(예전에 함께 지낼 친구로 골라 둔 것도) 그 친구가 짝꿍이다", () => {
    expect(currentCompanion([chooseCharacter(undefined, "soba", deps)])).toBe("soba");
    expect(currentCompanion([chooseCharacter(undefined, "yuzu", deps)])).toBe("yuzu");
  });

  it("AC-5 친구에게 지어 준 이름은 짝꿍을 바꾸거나 두지 않아도 친구별로 남는다", () => {
    let p = chooseCharacter(undefined, "pote", deps);
    p = namePet(p, "pote", "콩떡", deps);
    p = namePet(p, "fumi", "나비", deps);
    p = chooseCharacter(p, "fumi", deps);
    expect(currentCompanion([p])).toBeNull();
    expect(petName([p], "pote")).toBe("콩떡");
    expect(petName([p], "fumi")).toBe("나비");
  });
});
