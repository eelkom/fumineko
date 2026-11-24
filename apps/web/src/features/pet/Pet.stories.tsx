import type { Move } from "@nobinobi/pet-geometry";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { Pet, type PetProps } from "./Pet";
import { PetPlay } from "./PetPlay";
import { linkColor } from "@/shared/colors";
import { sampleLinks } from "./fixtures";

const meta = {
  title: "캐릭터/Pet",
  component: Pet,
  args: {
    links: sampleLinks(8, { rareEvery: 4, epicAt: 4 }),
    scarfColor: linkColor(4),
    linkLabel: (i: number, n: number) => `${i + 1}번째 마디, 전체 ${n}개`,
  },
  decorators: [(Story) => <div style={{ background: "var(--color-canvas)", padding: 24, overflowX: "auto", maxWidth: "100vw" }}><Story /></div>],
} satisfies Meta<typeof Pet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 처음 열었을 때: 선물 두 마디 */
export const Gift: Story = { args: { links: sampleLinks(2), scarfColor: linkColor("gift") } };
export const Week: Story = {};
export const Happy: Story = { args: { mood: "happy" } };
export const Sad: Story = { args: { mood: "sad" } };
export const Selected: Story = { args: { selectedId: "gift-1", onSelect: () => {} } };
export const FocusTimer: Story = { args: { tempLinks: 3.4, tempLabel: "+15cm" } };
/** 웹 앱 성능 기준의 긴 허리: 마디 200개 */
export const TwoHundredLinks: Story = { args: { links: sampleLinks(200, { rareEvery: 6, epicAt: 50 }) } };

/** 누르면 마디가 하나씩 늘어 스프링으로 자란다 */
function GrowDemo(args: PetProps) {
  const [n, setN] = useState(4);
  return (
    <div>
      <button type="button" onClick={() => setN((v) => v + 1)}>마디 늘리기</button>
      <Pet {...args} links={sampleLinks(n)} />
    </div>
  );
}
export const Grow: Story = { render: (args) => <GrowDemo {...args} /> };

/** 마이페이지 놀이. 동작 줄이기 설정이면 걷지 않고 동작은 멈춘 한 장면만 보인다 */
function PlayDemo({ links, scarfColor }: PetProps) {
  const [move, setMove] = useState<Move | null>(null);
  return (
    <div style={{ width: 380 }}>
      <PetPlay links={links} scarfColor={scarfColor} move={move} onMoveEnd={() => setMove(null)} />
      <div role="group" aria-label="캐릭터와 놀기" style={{ display: "flex", gap: 8, marginTop: 8 }}>
        {(["surf", "stretch", "roll"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={move === m} onClick={() => setMove(move === m ? null : m)}>
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
export const Play: Story = { render: (args) => <PlayDemo {...args} />, args: { links: sampleLinks(14, { rareEvery: 5 }) } };
