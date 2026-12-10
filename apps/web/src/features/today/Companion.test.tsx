import { chooseCharacter, updateProfile } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

afterEach(cleanup);
const evening = new Date(2026, 10, 26, 21);
const stage = () => screen.findByRole("region", { name: "지금까지 자란 허리" });

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
describe.skip("무대의 짝꿍", () => {
  it("AC-2 짝꿍이 없으면 무대에는 긴 몸의 후미만 있다", async () => {
    renderToday(createMemoryRepository(), evening);
    const root = await stage();
    expect([...root.querySelectorAll("svg[data-character]")].map((s) => s.getAttribute("data-character"))).toEqual(["fumi"]);
    expect(root.querySelector("[data-companion]")).toBeNull();
  });

  it.each(["soba", "pote", "yuzu"] as const)("AC-1 AC-2 짝꿍 %s를 골라도 긴 몸은 후미이고, 짝꿍은 마디 없는 보통 몸으로 담장 위에 있다", async (companion) => {
    renderToday(createMemoryRepository({ profiles: [chooseCharacter(undefined, companion, clockAt(evening))] }), evening);
    const root = await stage();
    const lead = root.querySelector(":scope svg[data-character=fumi]");
    expect(lead?.querySelectorAll("[data-part=pattern]").length).toBeGreaterThan(0);
    const box = root.querySelector(`[data-companion=${companion}]`)!;
    expect(box.querySelector(`svg[data-character=${companion}]`)?.querySelectorAll("[data-part=pattern]")).toHaveLength(0);
    expect(within(root).queryAllByRole("button", { name: /짝꿍/ })).toEqual([]);
  });

  it("AC-5 짝꿍 이름은 정해져 있어 예전에 지어 준 이름이 저장돼 있어도 유즈로 읽는다", async () => {
    const deps = clockAt(evening);
    renderToday(createMemoryRepository({ profiles: [updateProfile(chooseCharacter(undefined, "yuzu", deps), { names: { yuzu: "귤이" } }, deps)] }), evening);
    expect(within(await stage()).getByRole("img", { name: "짝꿍 유즈" })).toBeTruthy();
  });
});
