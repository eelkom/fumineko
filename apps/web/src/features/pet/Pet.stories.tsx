import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Pet } from "./Pet";
import { sampleLinks } from "./fixtures";

const meta = {
  title: "캐릭터/Pet",
  component: Pet,
  args: {
    links: sampleLinks(8, { rareEvery: 4, epicAt: 4 }),
    scarfColor: "var(--color-mood-4)",
    linkLabel: (i: number, n: number) => `${i + 1}번째 마디, 전체 ${n}개`,
  },
  decorators: [(Story) => <div style={{ background: "var(--color-canvas)", padding: 24, overflowX: "auto", maxWidth: "100vw" }}><Story /></div>],
} satisfies Meta<typeof Pet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 처음 열었을 때: 선물 두 마디 */
export const Gift: Story = { args: { links: sampleLinks(2), scarfColor: "var(--color-gift)" } };
export const Week: Story = {};
export const Happy: Story = { args: { mood: "happy" } };
export const Sad: Story = { args: { mood: "sad" } };
export const Selected: Story = { args: { selectedId: "gift-1", onSelect: () => {} } };
export const FocusTimer: Story = { args: { tempLinks: 3.4, tempLabel: "+15cm" } };
/** 웹 앱 성능 기준의 긴 허리: 마디 200개 */
export const TwoHundredLinks: Story = { args: { links: sampleLinks(200, { rareEvery: 6, epicAt: 50 }) } };
