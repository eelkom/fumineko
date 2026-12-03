import { screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderWithIntl } from "@/test/renderWithIntl";
import { createAppStore } from "./appStore";
import { AppStoreProvider, useAppStore, useSync } from "./AppStoreProvider";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Count() {
  const n = useAppStore((s) => s.segments.length);
  const sync = useSync((s) => s.status);
  return (
    <p>
      마디 {n} {sync ?? "동기화 없음"}
    </p>
  );
}

describe("AppStoreProvider", () => {
  it("저장소를 다 읽기 전에는 스켈레톤, 읽은 뒤에는 화면을 그리고, 넣은 저장소에는 동기화가 없다", async () => {
    const store = createAppStore(createMemoryRepository(), {
      now: () => new Date(2026, 10, 24, 9),
      uuid: () => crypto.randomUUID(),
    });
    renderWithIntl(
      <AppStoreProvider store={store}>
        <Count />
      </AppStoreProvider>,
    );
    expect(screen.getByText("기록을 불러오고 있어요")).toBeTruthy();
    expect(await screen.findByText("마디 1 동기화 없음")).toBeTruthy();
  });

  it("기록을 읽지 못하면 지우지 않았다는 안내와 새로고침 버튼을 보이고, 누르면 페이지를 다시 연다", async () => {
    const repo = createMemoryRepository();
    vi.spyOn(repo.segments, "getAll").mockRejectedValue(new Error("읽기 실패"));
    const write = vi.spyOn(repo, "write");
    const store = createAppStore(repo, { now: () => new Date(2026, 10, 24, 9), uuid: () => crypto.randomUUID() });
    const reload = vi.fn();
    vi.stubGlobal("location", { ...location, reload });
    renderWithIntl(
      <AppStoreProvider store={store}>
        <Count />
      </AppStoreProvider>,
    );
    expect((await screen.findByRole("alert")).textContent).toContain("이 기기에 저장된 기록은 지우지 않았어요");
    expect(screen.queryByText(/마디/)).toBeNull();
    // 실패한 읽기는 빈 기록으로 보지 않고 선물 마디도 새로 쓰지 않는다
    expect(write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "새로고침" }));
    expect(reload).toHaveBeenCalledOnce();
  });
});
