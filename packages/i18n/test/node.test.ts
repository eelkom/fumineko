import { describe, expect, it } from "vitest";
import { messages } from "../src";
import { messages as nodeMessages } from "../src/node";

describe("문구 입구", () => {
  it("Node 입구와 번들러 입구는 같은 언어와 같은 문구를 낸다", () => {
    expect(nodeMessages).toEqual(messages);
  });
});
