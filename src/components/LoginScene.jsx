import React, { memo } from "react";
import { SceneDefs, Packet } from "./LoginSceneParts.jsx";
import { AssemblyHub, Chassis, RobotArm, SupplierNode } from "./LoginSceneObjects.jsx";
import {
  CAR_SPLINES,
  CAR_TIMES,
  CAR_X,
  DESKTOP_ARMS,
  DESKTOP_HUB,
  DESKTOP_LAMPS,
  DESKTOP_NODES,
  DESKTOP_TRUNK,
  FLOOR_RAYS,
  LOOP_SECONDS,
  MOBILE_BELT_Y,
  MOBILE_CAR_SPLINES,
  MOBILE_CAR_TIMES,
  MOBILE_CAR_X,
  MOBILE_HUB,
  MOBILE_LOOP,
  MOBILE_NODES,
  MOBILE_TRUNK,
  trussPath,
} from "./loginSceneData.js";

const TRUSS = trussPath();
const CAR_VALUES = CAR_TIMES.map((t, i) => `${CAR_X[i]} 690`).join(";");
const MOBILE_CAR_VALUES = MOBILE_CAR_TIMES.map((t, i) => `${MOBILE_CAR_X[i]} ${MOBILE_BELT_Y}`).join(";");
/* One half-scale arm welded to the mobile belt band (local shoulder 340,588). */
const MOBILE_ARM_POSE = {
  bx: 340,
  upper: [-3, 4, -3],
  fore: [5, -5, 5],
  tool: [-4, 6, -4],
  dur: [6.8, 5.4, 4.6],
  delay: [-1.1, -2.6, -0.4],
  spark: [0.392, 0.472],
};
const DESKTOP_ROLLERS = Array.from({ length: 17 }, (_, i) => 58 + i * 94);
const FLOOR_ROWS = [762, 792, 830, 876];

function Floor({ width = 1600, height = 900, rays, beltY }) {
  return (
    <g className="sg-floor">
      <rect x="0" y={beltY} width={width} height={height - beltY} fill="url(#sg-floor)" />
      {rays.map((bx) => {
        const xTop = 800 + (bx - 800) * 0.36;
        return (
          <line
            key={bx}
            x1={xTop}
            y1={beltY}
            x2={bx}
            y2={height}
            stroke="#60a5fa"
            strokeOpacity="0.07"
            strokeWidth="1"
          />
        );
      })}
      {FLOOR_ROWS.map((y) => (
        <line
          key={y}
          x1="0"
          y1={y}
          x2={width}
          y2={y}
          stroke="#60a5fa"
          strokeOpacity={0.03 + (y - beltY) / 1300}
          strokeWidth="1"
        />
      ))}
      <ellipse cx="420" cy={beltY + 30} rx="480" ry="24" fill="url(#sg-glowBlue)" opacity="0.68" />
      <ellipse cx="1140" cy={beltY + 34} rx="380" ry="22" fill="url(#sg-glowBlue)" opacity="0.45" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Desktop scene                                                       */
/* ------------------------------------------------------------------ */

export const DesktopScene = memo(function DesktopScene({ motion }) {
  return (
    <svg
      className="sg-scene sg-scene--desktop"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs />
      <rect width="1600" height="900" fill="url(#sg-sky)" />

      {/* Atmosphere + far hall */}
      <ellipse cx="470" cy="440" rx="540" ry="300" fill="url(#sg-haze)" />
      <ellipse cx="1200" cy="300" rx="430" ry="270" fill="url(#sg-haze)" opacity="0.75" />
      <g fill="#7fb3f0" opacity="0.03">
        <rect x="70" y="120" width="180" height="600" />
        <rect x="340" y="120" width="180" height="600" />
        <rect x="610" y="120" width="180" height="600" />
        <rect x="880" y="120" width="180" height="600" />
        <rect x="1150" y="120" width="180" height="600" />
        <rect x="1420" y="120" width="180" height="600" />
      </g>
      <line x1="0" y1="118" x2="1600" y2="118" stroke="#7fb3f0" strokeOpacity="0.08" strokeWidth="1" />

      <Floor rays={FLOOR_RAYS} beltY={690} />

      {/* Hall structure: truss, columns, gantry, lamps and volumetric beams */}
      <g className="sg-structure">
        <path d={TRUSS} fill="none" stroke="#3a5a80" strokeOpacity="0.34" strokeWidth="1.4" />
        <rect x="0" y="148" width="1600" height="5" fill="#3a5a80" opacity="0.2" />
        {[24, 1108, 1544].map((x, i) => (
          <g key={x}>
            <rect x={x} y="62" width={i === 0 ? 26 : 28} height="690" fill="url(#sg-column)" />
            <line x1={x + 1} y1="68" x2={x + 1} y2="750" stroke="#7fb3f0" strokeOpacity="0.28" strokeWidth="1.4" />
            <rect x={x - 6} y="252" width={i === 0 ? 38 : 40} height="10" rx="2" fill="#152a44" opacity="0.9" />
            <rect x={x - 6} y="560" width={i === 0 ? 38 : 40} height="10" rx="2" fill="#152a44" opacity="0.9" />
          </g>
        ))}
        {DESKTOP_LAMPS.map((x, i) => (
          <g
            key={`beam-${x}`}
            className="sg-beam"
            style={{ animationDelay: `${-i * 2.3}s`, animationDuration: `${9 + i * 1.4}s` }}
          >
            <polygon points={`${x - 18},82 ${x + 18},82 ${x + 250},742 ${x - 250},742`} fill="url(#sg-beam)" />
          </g>
        ))}
        {DESKTOP_LAMPS.map((x, i) => (
          <g key={`lamp-${x}`}>
            <ellipse cx={x} cy="78" rx="120" ry="34" fill="url(#sg-glowWhite)" opacity="0.46" />
            <line x1={x} y1="38" x2={x} y2="70" stroke="#3a5a80" strokeOpacity="0.5" strokeWidth="2" />
            <rect x={x - 30} y="69" width="60" height="6" rx="3" fill="#091728" />
            <rect x={x - 24} y="74.5" width="48" height="4.5" rx="2.2" fill="#dbeafe" />
          </g>
        ))}
      </g>

      {/* Supplier network */}
      <g className="sg-network">
        {DESKTOP_NODES.map((n) => (
          <path
            key={`${n.id}-glow`}
            d={n.path}
            fill="none"
            stroke="#3b82f6"
            strokeOpacity="0.2"
            strokeWidth="8"
            strokeLinecap="round"
          />
        ))}
        <path d={DESKTOP_TRUNK} fill="none" stroke="#3b82f6" strokeOpacity="0.24" strokeWidth="11" strokeLinecap="round" />
        {DESKTOP_NODES.map((n) => (
          <path
            key={`${n.id}-core`}
            id={`sg-p-${n.id}`}
            className="sg-link__core"
            d={n.path}
            fill="none"
            stroke="url(#sg-link)"
            strokeWidth="1.8"
            strokeDasharray="3 8"
            style={{
              animationDuration: `${(n.dur * 2.6).toFixed(1)}s`,
              animationDelay: `${(n.begin * 0.35).toFixed(2)}s`,
            }}
          />
        ))}
        <path
          id="sg-trunk"
          className="sg-link__core sg-link__core--trunk"
          d={DESKTOP_TRUNK}
          fill="none"
          stroke="url(#sg-link)"
          strokeWidth="2.2"
          strokeDasharray="4 9"
        />
        {motion &&
          DESKTOP_NODES.map((n) => (
            <React.Fragment key={`${n.id}-packets`}>
              <Packet pathId={`sg-p-${n.id}`} dur={n.dur} begin={n.begin} />
              <Packet pathId={`sg-p-${n.id}`} dur={n.dur} begin={n.begin - n.dur * 0.5} halo={6.5} size={2} />
            </React.Fragment>
          ))}
        {motion &&
          [0, 1, 2].map((i) => (
            <Packet key={`trunk-packet-${i}`} pathId="sg-trunk" dur="3.4" begin={-i * 1.13} size={3} halo={10} />
          ))}
        {DESKTOP_NODES.map((n, i) => (
          <SupplierNode key={n.id} node={n} motion={motion} index={i} />
        ))}
        <AssemblyHub
          x={DESKTOP_HUB.x}
          y={DESKTOP_HUB.y}
          motion={motion}
          label="Vehicle assembly"
          tag="SYNC · LINE 04"
          labelX={DESKTOP_HUB.labelX}
          labelY={452}
        />
      </g>

      {/* Assembly line */}
      <g className="sg-line">
        {[130, 520, 900, 1320, 1520].map((x) => (
          <g key={x} fill="none" stroke="#152941" strokeWidth="7" strokeLinecap="round" opacity="0.9">
            <path d={`M ${x - 30} 738 L ${x - 16} 892`} />
            <path d={`M ${x + 30} 738 L ${x + 16} 892`} />
            <path d={`M ${x - 22} 804 H ${x + 22}`} strokeWidth="4" />
            <path d={`M ${x - 42} 892 H ${x + 42}`} strokeWidth="6" />
          </g>
        ))}
        <rect x="0" y="740" width="1600" height="5" fill="#38bdf8" opacity="0.14" />

        {DESKTOP_ARMS.map((pose) => (
          <RobotArm key={pose.bx} pose={pose} motion={motion} />
        ))}

        {/* Belt */}
        <rect x="0" y="690" width="1600" height="40" fill="url(#sg-belt)" />
        <rect x="0" y="690" width="1600" height="1.4" fill="#9bd7ff" opacity="0.5" />
        <line
          className="sg-belt__slats"
          x1="0"
          y1="704"
          x2="1600"
          y2="704"
          stroke="#4b93ff"
          strokeOpacity="0.42"
          strokeWidth="14"
          strokeDasharray="2 26"
        />
        <line
          className="sg-belt__slats sg-belt__slats--slow"
          x1="0"
          y1="722"
          x2="1600"
          y2="722"
          stroke="#60a5fa"
          strokeOpacity="0.26"
          strokeWidth="6"
          strokeDasharray="10 42"
        />
        {DESKTOP_ROLLERS.map((x) => (
          <circle key={x} cx={x} cy={716} r="5.5" fill="#0a1628" stroke="#3a5a80" strokeOpacity="0.5" strokeWidth="1.4" />
        ))}
        <rect x="0" y="730" width="1600" height="8" fill="#132843" />
        <rect x="0" y="730" width="1600" height="1" fill="#b7d6ff" opacity="0.22" />
        <rect x="0" y="738" width="1600" height="6" fill="#050b15" />

        {/* Chassis progressing along the line */}
        <g transform={motion ? "translate(-340 690)" : "translate(620 690)"}>
          {motion && (
            <>
              <animateTransform
                attributeName="transform"
                type="translate"
                values={CAR_VALUES}
                keyTimes={CAR_TIMES.join(";")}
                calcMode="spline"
                keySplines={CAR_SPLINES}
                dur={`${LOOP_SECONDS}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0;0"
                keyTimes="0;0.015;0.955;0.985;1"
                dur={`${LOOP_SECONDS}s`}
                repeatCount="indefinite"
              />
            </>
          )}
          <Chassis motion={motion} />
        </g>

        {/* Blueprint annotations */}
        <text className="sg-hud" x="64" y="674">
          LINE 04 · FINAL ASSEMBLY
        </text>
        {[
          [170, "ST-01"],
          [420, "ST-02"],
          [660, "ST-03"],
        ].map(([x, label]) => (
          <g key={label}>
            <line x1={x} y1="738" x2={x} y2="752" stroke="#60a5fa" strokeOpacity="0.45" strokeWidth="1" />
            <text className="sg-hud" x={x} y="766" textAnchor="middle">
              {label}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/* Mobile hero: supplier network feeding the assembly hub               */
/* ------------------------------------------------------------------ */

export const MobileHero = memo(function MobileHero({ motion }) {
  return (
    <svg
      className="sg-scene sg-scene--hero"
      viewBox="0 0 480 210"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs />
      <rect width="480" height="210" fill="url(#sg-heroFade)" />
      <ellipse cx="240" cy="120" rx="230" ry="120" fill="url(#sg-haze)" opacity="0.9" />

      {/* Ceiling lamps + volumetric beams */}
      {[
        [112, -2.4, 10],
        [368, -1.1, 12],
      ].map(([x, delay, dur]) => (
        <g
          key={x}
          className="sg-beam"
          style={{ animationDelay: `${delay}s`, animationDuration: `${dur}s` }}
        >
          <polygon points={`${x - 8},64 ${x + 8},64 ${x + 150},210 ${x - 150},210`} fill="url(#sg-beam)" />
        </g>
      ))}
      {[112, 368].map((x) => (
        <g key={`lamp-${x}`}>
          <ellipse cx={x} cy="62" rx="62" ry="18" fill="url(#sg-glowWhite)" opacity="0.4" />
          <rect x={x - 20} y="55" width="40" height="5" rx="2.5" fill="#091728" />
          <rect x={x - 15} y="59" width="30" height="3.4" rx="1.7" fill="#dbeafe" />
        </g>
      ))}

      {/* Supplier network */}
      <g className="sg-network">
        {MOBILE_NODES.map((n) => (
          <path
            key={`${n.id}-glow`}
            d={n.path}
            fill="none"
            stroke="#3b82f6"
            strokeOpacity="0.2"
            strokeWidth="7"
            strokeLinecap="round"
          />
        ))}
        <path d={MOBILE_TRUNK} fill="none" stroke="#3b82f6" strokeOpacity="0.24" strokeWidth="10" strokeLinecap="round" />
        {MOBILE_NODES.map((n) => (
          <path
            key={`${n.id}-core`}
            id={`sg-p-${n.id}`}
            className="sg-link__core"
            d={n.path}
            fill="none"
            stroke="url(#sg-link)"
            strokeWidth="1.6"
            strokeDasharray="3 8"
            style={{ animationDuration: `${(n.dur * 2.6).toFixed(1)}s` }}
          />
        ))}
        <path
          id="sg-mtrunk"
          className="sg-link__core sg-link__core--trunk"
          d={MOBILE_TRUNK}
          fill="none"
          stroke="url(#sg-link)"
          strokeWidth="2.2"
          strokeDasharray="4 9"
        />
        {motion &&
          MOBILE_NODES.map((n) => (
            <Packet key={`${n.id}-pkt`} pathId={`sg-p-${n.id}`} dur={n.dur} begin={n.begin} size={2.2} halo={7} />
          ))}
        {motion &&
          [0, 1].map((i) => (
            <Packet key={`m-trunk-${i}`} pathId="sg-mtrunk" dur="3.6" begin={-i * 1.8} size={2.6} halo={9} />
          ))}
        {MOBILE_NODES.map((n, i) => (
          <SupplierNode key={n.id} node={n} motion={false} index={i} compact />
        ))}
        <AssemblyHub x={MOBILE_HUB.x} y={MOBILE_HUB.y} size={44} motion={motion} compact />
      </g>
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/* Mobile belt band: moving conveyor, one arm and the vehicle           */
/* ------------------------------------------------------------------ */

export const MobileBelt = memo(function MobileBelt({ motion }) {
  const y = MOBILE_BELT_Y;
  return (
    <svg
      className="sg-scene sg-scene--belt"
      viewBox="0 0 480 160"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs />
      <rect width="480" height="160" fill="url(#sg-beltFade)" />
      <ellipse cx="240" cy={y + 34} rx="240" ry="20" fill="url(#sg-glowBlue)" opacity="0.55" />

      <g className="sg-line">
        <rect x="0" y={y} width="480" height="22" fill="url(#sg-belt)" />
        <rect x="0" y={y} width="480" height="1.2" fill="#9bd7ff" opacity="0.5" />
        <line
          className="sg-belt__slats"
          x1="0"
          y1={y + 11}
          x2="480"
          y2={y + 11}
          stroke="#4b93ff"
          strokeOpacity="0.42"
          strokeWidth="9"
          strokeDasharray="2 22"
        />
        <rect x="0" y={y + 22} width="480" height="5" fill="#132843" />
        <rect x="0" y={y + 27} width="480" height="4" fill="#050b15" />

        <g transform="translate(4 -241) scale(0.5)">
          <RobotArm pose={MOBILE_ARM_POSE} motion={motion} />
        </g>

        <g transform={`translate(${motion ? MOBILE_CAR_X[0] : 236} ${y})`}>
          {motion && (
            <>
              <animateTransform
                attributeName="transform"
                type="translate"
                values={MOBILE_CAR_VALUES}
                keyTimes={MOBILE_CAR_TIMES.join(";")}
                calcMode="spline"
                keySplines={MOBILE_CAR_SPLINES}
                dur={`${MOBILE_LOOP}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0;0"
                keyTimes="0;0.02;0.95;0.985;1"
                dur={`${MOBILE_LOOP}s`}
                repeatCount="indefinite"
              />
            </>
          )}
          <g transform="scale(0.5)">
            <Chassis motion={motion} duration={MOBILE_LOOP} />
          </g>
        </g>
      </g>
    </svg>
  );
});

export const FactoryScene = memo(function FactoryScene({ motion, compact }) {
  if (!compact) return <DesktopScene motion={motion} />;
  return (
    <>
      <MobileHero motion={motion} />
      <MobileBelt motion={motion} />
    </>
  );
});
