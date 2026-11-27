import { screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderWithIntl } from "@/test/renderWithIntl";
import { createAppStore } from "./appStore";
import { AppStoreProvider, useAppStore, useSync } from "./AppStoreProvider";

afterEach(cleanup);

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
    expect(await screen.findByText("마디 2 동기화 없음")).toBeTruthy();
  });
});
