import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Stamp, type StampFace } from "./Stamp";

const KINDS: StampFace[] = [5, 4, 3, 2, 1, "rest", "gift", "empty"];

/** Figma 우표 컴포넌트(기분 7 × 크기 L, M, S)와 같은 배열. 끝은 빈 우표 틀이다 */
function Sheet() {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {(
        [
          ["L", 58, 58],
          ["M", 20, 24],
          ["S", 8, 10],
        ] as const
      ).map(([size, width, height]) => (
        <div key={size} style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {KINDS.map((kind) => (
            <span key={kind} style={{ width, height, display: "block" }}>
              <Stamp kind={kind} size={size} className="story-stamp" />
            </span>
          ))}
        </div>
      ))}
      <style>{".story-stamp { width: 100%; height: 100%; }"}</style>
    </div>
  );
}

const meta = { title: "우표/Stamp", component: Sheet } satisfies Meta<typeof Sheet>;
export default meta;

export const AllKinds: StoryObj<typeof meta> = {};
