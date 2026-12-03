import { messages } from "@fumineko/i18n";
import type { Locale } from "@fumineko/i18n/locales";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import { useMemo } from "react";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "./appStore";
import { AppStoreProvider } from "./AppStoreProvider";

const deps = { now: () => new Date(2026, 11, 3, 9), uuid: () => crypto.randomUUID() };

/** 기록을 읽지 못하는 저장소. 앱을 열지 않고 기록 열기 실패 화면을 그린다 */
function failingStore() {
  const repo = createMemoryRepository();
  repo.segments.getAll = () => Promise.reject(new Error("스토리: 읽기 실패"));
  return createAppStore(repo, deps);
}

/** 읽기가 끝나지 않는 저장소. 불러오는 동안의 스켈레톤을 그린다 */
function pendingStore() {
  const repo = createMemoryRepository();
  repo.segments.getAll = () => new Promise(() => {});
  return createAppStore(repo, deps);
}

function StoreOpenPreview({ locale, kind }: { locale: Locale; kind: "failed" | "loading" }) {
  const store = useMemo(() => (kind === "failed" ? failingStore() : pendingStore()), [kind]);
  return (
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Seoul">
      <div style={{ width: "min(390px, 100vw)", padding: "0 16px" }}>
        <AppStoreProvider store={store}>
          <p>{locale}</p>
        </AppStoreProvider>
      </div>
    </NextIntlClientProvider>
  );
}

/** 기록 저장소를 열거나 읽지 못한 때와 읽는 동안. 실제 계정 데이터 없이 메모리 저장소로 그린다 */
const meta = {
  title: "기록/저장소 열기",
  component: StoreOpenPreview,
  args: { locale: "ko", kind: "failed" },
  argTypes: { locale: { control: "inline-radio", options: ["ko", "en", "ja"] } },
} satisfies Meta<typeof StoreOpenPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OpenFailed: Story = {};
/** 일본어를 320 폭에서. 안내가 줄을 바꿔도 새로고침 버튼이 안내 아래에 있어야 한다 */
export const OpenFailedNarrowJa: Story = { args: { locale: "ja" }, globals: { viewport: { value: "mobile1", isRotated: false } } };
export const OpenFailedEn: Story = { args: { locale: "en" } };
export const Loading: Story = { args: { kind: "loading" } };
