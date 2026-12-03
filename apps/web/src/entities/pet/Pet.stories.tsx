import { CHARACTERS } from "@fumineko/domain";
import type { Move } from "@fumineko/pet-geometry";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { Pet, type PetProps } from "./Pet";
import { PetPlay } from "./PetPlay";
import { EXPRESSIONS } from "./expression";
import { linkColor } from "@/shared/lib/colors";
import { sampleLinks } from "./fixtures";

const meta = {
  title: "캐릭터/Pet",
  component: Pet,
  args: {
    links: sampleLinks(8, { rareEvery: 4, epicAt: 4 }),
    moodColor: linkColor(4),
    linkLabel: (i: number, n: number) => `${i + 1}번째 마디, 전체 ${n}개`,
  },
  decorators: [(Story) => <div style={{ background: "var(--color-canvas)", padding: 24, overflowX: "auto", maxWidth: "100vw" }}><Story /></div>],
} satisfies Meta<typeof Pet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 처음 열었을 때: 선물 우표 한 장 */
export const Gift: Story = { args: { links: sampleLinks(1), moodColor: linkColor("gift") } };
/** 예전에 선물 마디 두 개를 받은 사람: 선물 우표 두 장이 그대로 남는다 */
export const OldGifts: Story = { args: { links: sampleLinks(4, { oldGifts: true }) } };
export const Week: Story = {};
export const Happy: Story = { args: { mood: "happy" } };
/** 친구 셋. 몸과 소품만 다르고 마디 배치는 같다 */
export const Soba: Story = { args: { character: "soba" } };
export const SobaHappy: Story = { args: { character: "soba", mood: "happy" } };
export const Pote: Story = { args: { character: "pote" } };
export const PoteHappy: Story = { args: { character: "pote", mood: "happy" } };
export const Yuzu: Story = { args: { character: "yuzu" } };
export const YuzuHappy: Story = { args: { character: "yuzu", mood: "happy" } };
/** 넷이 선물 마디만 가진 모습. 발이 같은 바닥에 닿는지 본다 */
function Lineup(args: PetProps) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-end", background: "linear-gradient(var(--color-canvas) 0 83%, var(--color-canvas-d) 83%)" }}>
      {CHARACTERS.map((c) => (
        <Pet key={c} {...args} character={c} links={sampleLinks(1)} />
      ))}
    </div>
  );
}
export const AllGift: Story = { render: (args) => <Lineup {...args} /> };
/** 후미 표정 아홉 가지(기본, 힘들어, 별로야, 그럭저럭, 좋아, 최고야, 답장, 쉬는 날, 잘 때). Figma 후미 얼굴 컴포넌트와 대조한다 */
export const Expressions: Story = {
  render: (args) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {EXPRESSIONS.map((e) => (
        <Pet key={e} {...args} links={sampleLinks(1)} expression={e} />
      ))}
    </div>
  ),
};
export const Selected: Story = { args: { selectedId: "l-1", onSelect: () => {} } };
export const FocusTimer: Story = { args: { tempLinks: 3.4, tempLabel: "+15cm" } };
/** 웹 앱 성능 기준의 긴 허리: 마디 200개 */
export const TwoHundredLinks: Story = { args: { links: sampleLinks(200, { rareEvery: 6, epicAt: 50 }) } };

/** 누르면 마디가 하나씩 늘어 내려앉으며 자란다 */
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
function PlayDemo({ links, character, moodColor }: PetProps) {
  const [move, setMove] = useState<Move | null>(null);
  return (
    <div style={{ width: 380 }}>
      <PetPlay links={links} character={character} moodColor={moodColor} move={move} onMoveEnd={() => setMove(null)} />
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
