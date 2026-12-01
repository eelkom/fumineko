import { createEntry, type DomainDeps } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { ReportScreen } from "./ReportScreen";
import { clockAt } from "@/test/clock";

afterEach(cleanup);

const TODAY = new Date(2026, 10, 26, 9);
const deps: DomainDeps = { now: () => TODAY, uuid: () => "70000000-0000-4000-8000-000000000001" };

function renderReport() {
  const repo = createMemoryRepository({ entries: [createEntry(deps, { mood: 4 })] });
  const store = createAppStore(repo, clockAt(TODAY));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <ReportScreen />
    </AppStoreProvider>,
  );
}

describe("돌아보기는 월간 하나", () => {
  it("AC-2 탭 머리 아래 바로 월간이 열리고 주간 탭은 없다", async () => {
    renderReport();
    expect(await screen.findByRole("heading", { level: 1, name: "돌아보기" })).toBeTruthy();
    expect(await screen.findByRole("article", { name: "11월의 후미" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
