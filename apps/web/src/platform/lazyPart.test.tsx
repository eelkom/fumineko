import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lazyPart } from "./lazyPart";
import { reportError } from "./reportError";

vi.mock("./reportError", () => ({ reportError: vi.fn() }));
afterEach(() => vi.clearAllMocks());

describe("늦게 불러오는 조각", () => {
  it("받으면 그대로 그린다", async () => {
    const Part = lazyPart(() => Promise.resolve(({ name }: { name: string }) => <p>{name}</p>));
    render(<Part name="안내" />);
    expect(await screen.findByText("안내")).toBeTruthy();
  });

  it("받지 못하면 오류를 알리고 그 자리만 비우며 나머지 화면은 남는다", async () => {
    const Part = lazyPart<object>(() => Promise.reject(new Error("chunk")));
    render(
      <main>
        <p>오늘</p>
        <Part />
      </main>,
    );
    await vi.waitFor(() => expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "chunk" })));
    expect(await screen.findByText("오늘")).toBeTruthy();
  });
});
