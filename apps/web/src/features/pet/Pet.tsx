import { FRAME, frontX, giftJoint, linkLayout, seamIndices, type LinkSource } from "@nobinobi/pet-geometry";
import type { PatternId, Rarity } from "@nobinobi/domain";
import type { ReactNode } from "react";
import { COAT, Front, INK, LINK_BODY, LinkPattern, paint, Rear, Scarf } from "./art";
import styles from "./Pet.module.css";

export interface PetLink {
  id: string;
  source: LinkSource;
  patternId: PatternId;
  rarity: Rarity;
  /** 기록·집중 마디의 천 조각 색(CSS 색). 선물 마디는 없다 */
  ground?: string;
}

export interface PetProps {
  links: readonly PetLink[];
  /** 목도리 색. 가장 최근 기록의 기분 색 */
  scarfColor: string;
  className?: string;
}

const { linkW, linkOverlap, bodyY, bodyH } = FRAME;

/**
 * 허리가 긴 캐릭터 한 마리. 마디 배치·이음선·선물 덩이는 `@nobinobi/pet-geometry`가 정한다.
 */
export function Pet({ links, scarfColor, className }: PetProps) {
  const n = links.length;
  const sources = links.map((l) => l.source);
  const bodyLen = n * linkW;
  const at = linkLayout(n);
  const W = frontX(bodyLen) + FRAME.frontW;
  const fx = `translate(${frontX(bodyLen)} 0)`;

  const bodies = (ol: boolean): ReactNode => (
    <>
      {at.map(({ x, w }, k) => (
        <rect key={links[k]?.id} data-part="link" data-k={k} {...LINK_BODY} x={x - linkOverlap} width={w + linkOverlap * 2} {...paint(ol, COAT.base)} />
      ))}
      {at.map(({ x }, k) =>
        giftJoint(sources, k) ? <rect key={`b${k}`} data-part="bridge" x={x - 8} y={bodyY} width="16" height={bodyH} {...paint(ol, COAT.base)} /> : null,
      )}
    </>
  );

  return (
    <svg className={[styles.pet, className].filter(Boolean).join(" ")} width={W} height={FRAME.height} viewBox={`0 0 ${W} ${FRAME.height}`} role="img">
      <g data-layer="outline">
        <Rear ol />
        {bodies(true)}
        <g data-part="front" transform={fx}>
          <Front ol />
        </g>
      </g>
      <g data-layer="fill">
        <Rear ol={false} />
        {bodies(false)}
        <g>
          {seamIndices(sources).map((k) => {
            const x = at[k]?.x ?? 0;
            return <line key={k} data-part="seam" data-k={k} x1={x} x2={x} y1={bodyY + 6} y2={bodyY + bodyH - 5} stroke={INK} strokeOpacity=".28" strokeWidth="1.6" strokeLinecap="round" />;
          })}
        </g>
        <g data-part="patterns">
          {links.map((l, k) => (
            <g key={l.id} data-part="pattern" data-k={k} transform={`translate(${at[k]?.x ?? 0} 0)`}>
              <LinkPattern patternId={l.patternId} rarity={l.rarity} ground={l.source === "gift" ? null : (l.ground ?? null)} continuesGift={giftJoint(sources, k)} />
            </g>
          ))}
        </g>
        <g data-part="front" transform={fx}>
          <Front ol={false} />
          <Scarf color={scarfColor} />
        </g>
      </g>
    </svg>
  );
}
