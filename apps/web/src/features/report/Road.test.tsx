import { createGiftSegments, createSegment, MILESTONES, type DomainDeps } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { createTranslator } from "next-intl";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { Road } from "./Road";

afterEach(cleanup);

const TODAY = new Date(2026, 10, 26, 9);
let n = 0;
const deps: DomainDeps = { now: () => TODAY, uuid: () => `80000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
/** 선물 두 마디(10cm)에 기록 마디 count개를 더한 허리 */
const body = (count: number) => [...createGiftSegments(deps), ...Array.from({ length: count }, () => createSegment(deps, { source: "daily_entry", mood: 3 }))];

async function renderRoad(count: number) {
  const store = createAppStore(createMemoryRepository({ segments: body(count) }), clockAt(TODAY));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <Road />
    </AppStoreProvider>,
  );
  return screen.findByRole("region", { name: "지나온 길" });
}

describe("AC-7 지나온 길", () => {
  it("AC-7 넘은 사물만 늘어놓고 지금 허리와 다음 사물까지의 거리를 재촉하지 않는 말로 쓴다", async () => {
    // 10cm + 22마디 = 120cm: 연필(15)과 바게트(65)를 넘었고 소파(200)까지 80cm
    const road = await renderRoad(22);
    const line = within(road).getByRole("list", { name: "지나온 사물과 지금 자리" });
    expect(within(line).getAllByRole("img").map((el) => el.getAttribute("aria-label"))).toEqual(["연필", "바게트", "지금 여기"]);
    expect(within(road).getByText("지금 허리 1m 20cm예요.")).toBeTruthy();
    expect(within(road).getByText("다음에 만날 건 소파예요. 80cm 앞이에요.")).toBeTruthy();
    expect(road.textContent).not.toMatch(/남았/);
  });

  it("AC-7 아직 아무것도 넘지 않았으면 지금 자리의 후미 머리만 있고 연필까지의 거리를 쓴다", async () => {
    const road = await renderRoad(0);
    expect(within(road).getAllByRole("img").map((el) => el.getAttribute("aria-label"))).toEqual(["지금 여기"]);
    expect(within(road).getByText("다음에 만날 건 연필이에요. 5cm 앞이에요.")).toBeTruthy();
  });
});

describe("AC-7 고래를 넘은 뒤", () => {
  it("AC-7 사물 여섯을 모두 늘어놓고, 다음 사물 대신 다 지나왔다는 말을 쓴다", async () => {
    // 10cm + 498마디 = 2500cm(고래)
    const road = await renderRoad(498);
    expect(within(road).getAllByRole("img")).toHaveLength(7);
    expect(within(road).getByText("고래보다 길어졌어요. 이제 바다에서도 제일 길어요.")).toBeTruthy();
  });
});

describe("지나온 길 문구", () => {
  it.each(LOCALES)("%s: 다음 사물 문장은 마일스톤마다 그 사물 이름을 쓴다(고래로 떨어지지 않는다)", (locale) => {
    const t = createTranslator({ locale, messages: messages[locale] });
    for (const m of MILESTONES) {
      const name = t(`milestone.${m.id}`).replace(/^an? /, "");
      expect(t("road.next", { id: m.id, remaining: "1cm" })).toContain(name);
    }
  });
});
