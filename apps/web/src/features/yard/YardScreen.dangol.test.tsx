import { createSegment } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { YardScreen } from "./YardScreen";

const build = vi.hoisted(() => ({ app: false, pay: false }));
vi.mock("@/platform/buildTarget", () => ({
  get isAppBuild() {
    return build.app;
  },
}));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    get available() {
      return build.pay;
    },
    status: async () => ({ active: false, plan: null, source: null, trialEndsAt: null, willRenew: false, periodEndsAt: null }),
    subscribe: () => () => undefined,
  },
}));

afterEach(cleanup);

async function renderYard() {
  const now = new Date(2026, 11, 14, 13);
  const repo = createMemoryRepository({ segments: [createSegment({ now: () => now, uuid: () => "70000000-0000-4000-8000-000000000001" }, { source: "gift" })] });
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(now))}>
      <YardScreen />
    </AppStoreProvider>,
  );
  await screen.findByRole("heading", { name: "후미네 마당" });
}

describe("마당의 단골 입구", () => {
  it.each([
    { app: false, pay: false, shown: true, title: "웹에는 입구가 보인다" },
    { app: true, pay: true, shown: true, title: "결제할 수 있는 iOS 앱에는 입구가 보인다" },
    { app: true, pay: false, shown: false, title: "결제가 없는 앱에는 입구가 없다" },
  ])("AC-7 $title", async ({ app, pay, shown }) => {
    Object.assign(build, { app, pay });
    await renderYard();
    expect(screen.queryByRole("heading", { name: "후미네 마당이 북적여요" }) !== null).toBe(shown);
  });
});
