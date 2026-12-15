import React, { memo } from "react";
import { SceneDefs, Packet, SparkBurst } from "./LoginSceneParts.jsx";
import { AssemblyHub, RobotArm, SupplierNode, Vehicle } from "./LoginSceneObjects.jsx";
import {
  BELT_Y,
  CAR_KEY_TIMES,
  CAR_SPLINES,
  CAR_WINDOWS,
  CAR_X,
  DESKTOP_ARMS,
  DESKTOP_CAR_STOP,
  DESKTOP_DOCK,
  DESKTOP_HUB,
  DESKTOP_LAMPS,
  DESKTOP_NODES,
  DESKTOP_RAIL,
  DESKTOP_SPARKS,
  DESKTOP_TRUNK,
  FLOOR_RAYS,
  FLOOR_ROWS,
  LOOP_SECONDS,
  MOBILE_ARM,
  MOBILE_ARM_TIMELINE,
  MOBILE_BELT_Y,
  MOBILE_CAR_SPLINES,
  MOBILE_CAR_TIMES,
  MOBILE_CAR_X,
  MOBILE_FEED_ANGLES,
  MOBILE_HUB,
  MOBILE_LOOP,
  MOBILE_NODES,
  MOBILE_SPARKS,
  MOBILE_TRUNK,
  MOBILE_WINDOWS,
  STATIONS,
  STATION_HOLDS,
  trussPath,
  wheelSpin,
  windowPulse,
} from "./loginSceneData.js";

const TRUSS = trussPath();

const CAR_Y = BELT_Y;
const CAR_KEYTIMES = CAR_KEY_TIMES.join(";");
const CAR_VALUES = CAR_KEY_TIMES.map((t, i) => `${CAR_X[i]} ${CAR_Y}`).join(";");
const SPIN_REAR = wheelSpin(CAR_KEY_TIMES, CAR_X, -1);
const SPIN_FRONT = wheelSpin(CAR_KEY_TIMES, CAR_X, 1);

const MOBILE_CAR_VALUES = MOBILE_CAR_TIMES.map((t, i) => `${MOBILE_CAR_X[i]} ${MOBILE_BELT_Y}`).join(";");
const SPIN_MOBILE_R = wheelSpin(MOBILE_CAR_TIMES, MOBILE_CAR_X, -1);
const SPIN_MOBILE_F = wheelSpin(MOBILE_CAR_TIMES, MOBILE_CAR_X, 1);
const MOBILE_ARM_OBJ = { ...MOBILE_ARM, timeline: MOBILE_ARM_TIMELINE };

const DESKTOP_ROLLERS = Array.from({ length: 17 }, (_, i) => 58 + i * 94);

/* Deterministic dust / bokeh field (no Math.random at render time). */
const DUST = Array.from({ length: 18 }, (_, i) => ({
  x: 56 + i * 88 + ((i * 37) % 37),
  y: 110 + ((i * 97) % 540),
  r: 0.9 + (i % 4) * 0.5,
  dur: 10 + (i % 5) * 2.6,
  delay: -((i * 3.1) % 15),
  dx: (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 5),
  dy: -(12 + (i % 4) * 6),
  warm: i % 5 === 0,
}));

const BOKEH = [
  { x: 186, y: 604, r: 42, warm: true, dur: 17, delay: -3 },
  { x: 478, y: 540, r: 52, warm: false, dur: 21, delay: -9 },
  { x: 702, y: 468, r: 34, warm: true, dur: 15, delay: -6 },
  { x: 1062, y: 560, r: 58, warm: false, dur: 23, delay: -12 },
  { x: 1340, y: 470, r: 46, warm: true, dur: 19, delay: -1 },
];

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

function Haze() {
  return (
    <>
      <ellipse cx="330" cy="420" rx="520" ry="330" fill="url(#sg-haze)" />
      <ellipse cx="1160" cy="300" rx="430" ry="270" fill="url(#sg-haze)" opacity="0.7" />
      <ellipse cx="150" cy="150" rx="430" ry="230" fill="url(#sg-hazeWarm)" opacity="0.85" />
      <ellipse cx="860" cy="560" rx="520" ry="200" fill="url(#sg-hazeWarm)" opacity="0.35" />
      <ellipse cx="70" cy="770" rx="520" ry="120" fill="url(#sg-hazeWarm)" opacity="0.55" />
    </>
  );
}

function Lamp({ lamp, index, motion }) {
  const warm = lamp.tone === "warm";
  const y = 78;
  const tilt = 6 + (index % 2) * 2;
  return (
    <g>
      {motion && lamp.sweep && (
        <g>
          <animateTransform
            attributeName="transform"
            type="rotate"
            values={`${-tilt} ${lamp.x} ${y};${tilt} ${lamp.x} ${y};${-tilt} ${lamp.x} ${y}`}
            keyTimes="0;0.5;1"
            calcMode="spline"
            keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
            dur={`${lamp.dur + 3}s`}
            begin={`${lamp.phase}s`}
            repeatCount="indefinite"
          />
          <polygon
            points={`${lamp.x - 8},${y} ${lamp.x + 8},${y} ${lamp.x + 128},764 ${lamp.x - 128},764`}
            fill={warm ? "url(#sg-sweepWarm)" : "url(#sg-sweepCool)"}
            opacity="0.82"
          />
        </g>
      )}
      <g className="sg-beam" style={{ animationDelay: `${lamp.phase}s`, animationDuration: `${lamp.dur}s` }}>
        <polygon
          points={`${lamp.x - 16},${y} ${lamp.x + 16},${y} ${lamp.x + 244},764 ${lamp.x - 244},764`}
          fill={warm ? "url(#sg-beamWarm)" : "url(#sg-beamCool)"}
        />
      </g>
      <line x1={lamp.x} y1="42" x2={lamp.x} y2="62" stroke="#3a5a80" strokeOpacity="0.55" strokeWidth="2" />
      <ellipse cx={lamp.x} cy={y} rx="128" ry="38" fill="url(#sg-glowWhite)" opacity={warm ? 0.26 : 0.36} />
      <ellipse cx={lamp.x} cy={y - 1} rx="86" ry="28" fill={warm ? "url(#sg-glowWarm)" : "url(#sg-glowBlue)"} opacity="0.55" />
      <rect x={lamp.x - 34} y="61" width="68" height="10" rx="3" fill="#081524" stroke="#2e4c6e" strokeWidth="1" />
      <rect x={lamp.x - 27} y="70" width="54" height="5" rx="2.4" fill={warm ? "url(#sg-lampWarm)" : "url(#sg-lampCool)"} />
    </g>
  );
}

function FarLayer({ motion, tablet }) {
  return (
    <g className={motion ? "sg-cam sg-cam--far" : undefined}>
      {/* distant hall bays */}
      <g fill="url(#sg-farFill)" opacity="0.62">
        <rect x="-120" y="176" width="250" height="470" />
        <rect x="150" y="150" width="250" height="496" />
        <rect x="420" y="186" width="240" height="460" />
        <rect x="680" y="160" width="240" height="486" />
        <rect x="940" y="182" width="250" height="464" />
        <rect x="1210" y="156" width="250" height="490" />
        <rect x="1480" y="180" width="260" height="466" />
      </g>
      {/* far gantry cranes */}
      <g opacity="0.66">
        <rect x="110" y="212" width="600" height="12" fill="#12283f" />
        <path d="M 110 224 H 710" stroke="#1d3856" strokeWidth="1.2" />
        <path d="M 130 224 L 152 236 L 174 224 L 196 236 L 218 224 L 240 236 L 262 224 L 284 236 L 306 224 L 328 236 L 350 224 L 372 236 L 394 224 L 416 236 L 438 224 L 460 236 L 482 224 L 504 236 L 526 224 L 548 236 L 570 224 L 592 236 L 614 224 L 636 236 L 658 224 L 680 236 L 702 224" fill="none" stroke="#1b3552" strokeWidth="1" opacity="0.7" />
        <rect x="372" y="218" width="46" height="21" rx="2" fill="#17304b" />
        <line x1="388" y1="239" x2="388" y2="330" stroke="#1b3552" strokeWidth="1.2" />
        <line x1="402" y1="239" x2="402" y2="330" stroke="#1b3552" strokeWidth="1.2" />
        <path d="M 395 330 C 386 338 386 350 395 352 C 404 350 404 338 395 330 Z" fill="none" stroke="#294866" strokeWidth="1.6" />
        <circle cx="414" cy="216" r="2" fill="#f5b56b" opacity="0.8" />
      </g>
      <g opacity="0.5">
        <rect x="900" y="186" width="610" height="11" fill="#12283f" />
        <rect x="1188" y="191" width="42" height="19" rx="2" fill="#17304b" />
        <line x1="1204" y1="210" x2="1204" y2="296" stroke="#1b3552" strokeWidth="1.2" />
        <line x1="1216" y1="210" x2="1216" y2="296" stroke="#1b3552" strokeWidth="1.2" />
        <path d="M 1210 296 C 1201 304 1201 316 1210 318 C 1219 316 1219 304 1210 296 Z" fill="none" stroke="#294866" strokeWidth="1.6" />
      </g>
      {!tablet && (
        <g opacity="0.78">
          {/* distant silos, tanks and storage racks */}
          <rect x="206" y="486" width="40" height="204" rx="18" fill="#0c1c31" />
          <rect x="252" y="520" width="30" height="170" rx="13" fill="#0d1f36" />
          <path d="M 206 520 H 246 M 252 552 H 282" stroke="#1e3a59" strokeWidth="1" />
          <rect x="140" y="560" width="52" height="130" fill="#0b1a2e" />
          <path d="M 140 574 H 192 M 140 590 H 192 M 140 606 H 192" stroke="#18304c" strokeWidth="1.2" />
          <rect x="728" y="502" width="44" height="188" rx="5" fill="#0c1c31" />
          <rect x="736" y="470" width="28" height="34" fill="#0d1f36" />
          <path d="M 738 486 H 762 M 750 470 V 504" stroke="#1e3a59" strokeWidth="1" />
          <rect x="1178" y="542" width="142" height="148" fill="#0b1a2e" />
          {[1192, 1220, 1248, 1276, 1304].map((x) => (
            <line key={x} x1={x} y1="552" x2={x} y2="690" stroke="#162c46" strokeWidth="1.4" />
          ))}
          <rect x="1426" y="524" width="56" height="166" rx="24" fill="#0c1c31" />
          <circle cx="1454" cy="524" r="24" fill="#0d1f36" />
        </g>
      )}
      {/* distant window / status lights */}
      <g opacity="0.65">
        {[
          [276, 248, "#f5b56b"],
          [318, 262, "#7cc4ff"],
          [486, 240, "#67e8f9"],
          [720, 286, "#f5b56b"],
          [780, 264, "#7cc4ff"],
          [1010, 300, "#67e8f9"],
          [1066, 280, "#f5b56b"],
          [1298, 250, "#7cc4ff"],
          [1352, 268, "#6ee7b7"],
          [1542, 246, "#f5b56b"],
        ].map(([x, y, c]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="9" height="2.6" rx="1.3" fill={c} opacity="0.5" />
        ))}
      </g>
    </g>
  );
}

function HallStructure({ motion }) {
  return (
    <g className={motion ? "sg-cam sg-cam--mid" : undefined}>
      {/* back wall panel seams */}
      <g opacity="0.5">
        <line x1="-160" y1="470" x2="1760" y2="470" stroke="#7fb3f0" strokeOpacity="0.06" strokeWidth="1" />
        <line x1="-160" y1="612" x2="1760" y2="612" stroke="#7fb3f0" strokeOpacity="0.05" strokeWidth="1" />
        {[210, 400, 640, 1010, 1230, 1500].map((x) => (
          <line key={x} x1={x} y1="128" x2={x} y2="684" stroke="#7fb3f0" strokeOpacity="0.04" strokeWidth="1" />
        ))}
      </g>
      {/* ceiling truss + overhead duct run */}
      <path d={TRUSS} fill="none" stroke="#3a5a80" strokeOpacity="0.34" strokeWidth="1.4" />
      <rect x="-160" y="88" width="1920" height="11" rx="3" fill="url(#sg-duct)" opacity="0.85" />
      <line x1="-160" y1="89.4" x2="1760" y2="89.4" stroke="#7fb3f0" strokeOpacity="0.16" strokeWidth="1" />
      {[-100, 60, 240, 420, 600, 780, 960, 1140, 1320, 1500, 1680].map((x) => (
        <rect key={x} x={x} y="86.6" width="6" height="13.8" rx="1.4" fill="#1d3654" opacity="0.9" />
      ))}
      {/* structural columns */}
      {[
        [28, 24, 58, 700],
        [1118, 26, 58, 700],
        [1560, 26, 58, 700],
      ].map(([x, w, y, h]) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={h} fill="url(#sg-column)" />
          <line x1={x + 1.5} y1={y + 6} x2={x + 1.5} y2={y + h - 10} stroke="#7fb3f0" strokeOpacity="0.22" strokeWidth="1.2" />
          <rect x={x - 5} y="258" width={w + 10} height="9" rx="2" fill="#152a44" />
          <rect x={x - 5} y="566" width={w + 10} height="9" rx="2" fill="#152a44" />
          <rect x={x - 7} y="640" width={w + 14} height="60" fill="url(#sg-steelBand)" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M ${x - 5 + i * 8} 662 L ${x + 1 + i * 8} 652 L ${x + 6 + i * 8} 652 L ${x + i * 8} 662 Z`}
              fill={i % 2 === 0 ? "#e0a048" : "#0a1526"}
              opacity={i % 2 === 0 ? 0.5 : 0.8}
            />
          ))}
        </g>
      ))}

      {/* background stamping press — right bay */}
      <g opacity="0.94">
        <rect x="1064" y="446" width="118" height="34" rx="3" fill="url(#sg-midMachine)" stroke="#27415f" strokeWidth="1" />
        <rect x="1068" y="480" width="20" height="170" fill="url(#sg-midMachine)" stroke="#223a56" strokeWidth="0.8" />
        <rect x="1158" y="480" width="20" height="170" fill="url(#sg-midMachine)" stroke="#223a56" strokeWidth="0.8" />
        <rect x="1088" y="492" width="70" height="104" fill="#050e1b" />
        <rect x="1088" y="498" width="70" height="30" fill="url(#sg-steelBand)" opacity="0.9" />
        <rect x="1096" y="522" width="54" height="4" fill="#ffb765" opacity="0.5" />
        <rect x="1088" y="596" width="70" height="22" fill="#12263e" stroke="#27415f" strokeWidth="0.8" />
        <rect x="1088" y="596" width="70" height="2" fill="#ffb765" opacity="0.35" />
        <rect x="1058" y="650" width="130" height="42" rx="2" fill="url(#sg-steelBand)" stroke="#223a56" strokeWidth="0.9" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path
            key={i}
            d={`M ${1062 + i * 16} 690 L ${1070 + i * 16} 676 L ${1076 + i * 16} 676 L ${1068 + i * 16} 690 Z`}
            fill={i % 2 === 0 ? "#e0a048" : "#0a1526"}
            opacity={i % 2 === 0 ? 0.55 : 0.85}
          />
        ))}
        <rect x="1110" y="420" width="4" height="26" fill="#1a3049" />
        <circle className="sg-led-blink" cx="1112" cy="417" r="3" fill="#fbbf6b" />
        <circle cx="1122" cy="431" r="2" fill="#6ee7b7" opacity="0.7" />
        <path d="M 1064 470 C 1040 478 1038 520 1060 540 L 1068 540 L 1068 493 Z" fill="#12263e" opacity="0.85" />
      </g>

      {/* background controller bank — left bay */}
      <g opacity="0.94">
        <rect x="100" y="512" width="88" height="180" rx="4" fill="url(#sg-midMachine)" stroke="#27415f" strokeWidth="1" />
        <rect x="108" y="522" width="72" height="36" rx="2" fill="#07182a" stroke="#27415f" strokeWidth="0.8" />
        <rect x="116" y="530" width="24" height="3.4" rx="1.7" fill="#67e8f9" opacity="0.55" />
        <rect x="116" y="539" width="40" height="2.6" rx="1.3" fill="#3b82f6" opacity="0.5" />
        <circle className="sg-led-blink" cx="168" cy="531" r="2.4" fill="#fbbf6b" />
        <circle cx="168" cy="541" r="2" fill="#6ee7b7" opacity="0.7" />
        <rect x="108" y="566" width="72" height="7" rx="2" fill="#0a192c" />
        {[116, 126, 136, 146, 156, 166, 176].map((x) => (
          <line key={x} x1={x} y1="594" x2={x} y2="630" stroke="#1c3350" strokeWidth="2" />
        ))}
        <rect x="108" y="640" width="72" height="30" rx="2" fill="#081627" stroke="#1c3350" strokeWidth="0.8" />
        <circle cx="120" cy="655" r="4" fill="#0c1c33" stroke="#3a5a80" strokeWidth="1" />
        <circle cx="120" cy="655" r="1.4" fill="#ffb765" opacity="0.8" />
        <rect x="132" y="652" width="36" height="3" rx="1.5" fill="#27415f" />
        <rect x="132" y="659" width="24" height="2.4" rx="1.2" fill="#1c3350" />
        <rect x="94" y="686" width="100" height="8" fill="#0b192c" />
      </g>

      {/* overhead gantry rail for ST-03 optical cell */}
      <g className="sg-gantry">
        <line x1={DESKTOP_RAIL.x1} y1={DESKTOP_RAIL.y} x2={DESKTOP_RAIL.x2} y2={DESKTOP_RAIL.y} stroke="#081424" strokeWidth="9" strokeLinecap="round" />
        <line x1={DESKTOP_RAIL.x1} y1={DESKTOP_RAIL.y - 4.2} x2={DESKTOP_RAIL.x2} y2={DESKTOP_RAIL.y - 4.2} stroke="#3a5a80" strokeOpacity="0.62" strokeWidth="1.2" />
        <line x1={DESKTOP_RAIL.x1} y1={DESKTOP_RAIL.y + 4.6} x2={DESKTOP_RAIL.x2} y2={DESKTOP_RAIL.y + 4.6} stroke="#67e8f9" strokeOpacity="0.22" strokeWidth="1" />
        {[520, 700, 1096].map((x) => (
          <line key={x} x1={x} y1="58" x2={x} y2={DESKTOP_RAIL.y - 4} stroke="#2b4767" strokeOpacity="0.4" strokeWidth="1.4" />
        ))}
        <line x1={DESKTOP_RAIL.x2 - 3} y1={DESKTOP_RAIL.y + 4} x2={DESKTOP_RAIL.x2 - 3} y2="690" stroke="#1a3049" strokeWidth="6" />
        <line x1={DESKTOP_RAIL.x2 - 8} y1={DESKTOP_RAIL.y + 6} x2={DESKTOP_RAIL.x2 - 8} y2="686" stroke="#67e8f9" strokeOpacity="0.16" strokeWidth="1" />
      </g>
    </g>
  );
}

function Floor() {
  const beltY = BELT_Y;
  return (
    <g className="sg-floor">
      <rect x="-160" y={beltY} width="1920" height="220" fill="url(#sg-floor)" />
      {/* perspective grid */}
      {FLOOR_RAYS.map((bx) => {
        const xTop = 800 + (bx - 800) * 0.38;
        return (
          <line
            key={bx}
            x1={xTop}
            y1={beltY + 44}
            x2={bx}
            y2="930"
            stroke="#60a5fa"
            strokeOpacity="0.075"
            strokeWidth="1"
          />
        );
      })}
      {FLOOR_ROWS.map((y) => (
        <line
          key={y}
          x1="-160"
          y1={y}
          x2="1760"
          y2={y}
          stroke="#60a5fa"
          strokeOpacity={0.035 + (y - beltY) / 1400}
          strokeWidth="1"
        />
      ))}
      {/* warm + cool reflections pooled on the floor */}
      <ellipse cx="184" cy={beltY + 62} rx="330" ry="28" fill="url(#sg-glowWarm)" opacity="0.34" />
      <ellipse cx="540" cy={beltY + 56} rx="400" ry="26" fill="url(#sg-glowBlue)" opacity="0.55" />
      <ellipse cx="850" cy={beltY + 62} rx="280" ry="22" fill="url(#sg-glowWarm)" opacity="0.26" />
      <ellipse cx="1250" cy={beltY + 58} rx="440" ry="28" fill="url(#sg-glowBlue)" opacity="0.46" />
      {/* amber AGV lane */}
      <line x1="-100" y1={beltY + 78} x2="1700" y2={beltY + 78} stroke="#f5b56b" strokeOpacity="0.16" strokeWidth="1.4" strokeDasharray="28 20" />
      <line x1="-100" y1={beltY + 84} x2="1700" y2={beltY + 84} stroke="#f5b56b" strokeOpacity="0.07" strokeWidth="1" />
      {/* conveyor support legs */}
      {[130, 520, 900, 1320, 1520].map((x) => (
        <g key={x} fill="none" stroke="#132741" strokeWidth="7" strokeLinecap="round" opacity="0.92">
          <path d={`M ${x - 30} 742 L ${x - 16} 892`} />
          <path d={`M ${x + 30} 742 L ${x + 16} 892`} />
          <path d={`M ${x - 22} 808 H ${x + 22}`} strokeWidth="4" />
          <path d={`M ${x - 42} 892 H ${x + 42}`} strokeWidth="6" />
          <path d={`M ${x - 28} 746 L ${x - 15} 890`} stroke="#60a5fa" strokeOpacity="0.14" strokeWidth="1.2" />
        </g>
      ))}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Desktop scene                                                       */
/* ------------------------------------------------------------------ */

export const DesktopScene = memo(function DesktopScene({ motion, tablet = false }) {
  const dur = `${LOOP_SECONDS}s`;
  const scan = CAR_WINDOWS.scan;
  const dust = motion ? (tablet ? DUST.filter((_, i) => i % 3 === 0) : DUST) : [];

  return (
    <svg
      className="sg-scene sg-scene--desktop"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs />
      <rect x="-200" y="-10" width="2000" height="930" fill="url(#sg-sky)" />
      <Haze />

      <FarLayer motion={motion} tablet={tablet} />
      <HallStructure motion={motion} />
      <Floor />

      {/* High-bay lighting: warm + cool cones, breathing beams and sweeping spots */}
      <g className="sg-lamps">
        {DESKTOP_LAMPS.map((lamp, i) => (
          <Lamp key={lamp.x} lamp={lamp} index={i} motion={motion} />
        ))}
      </g>
      {/* ceiling glare */}
      <ellipse cx="800" cy="-30" rx="900" ry="120" fill="url(#sg-glowBlue)" opacity="0.35" />

      {/* Supplier network + hub */}
      <g className="sg-network">
        {DESKTOP_NODES.map((n) => (
          <path
            key={`${n.id}-glow`}
            d={n.path}
            fill="none"
            stroke={n.accent}
            strokeOpacity="0.1"
            strokeWidth="7"
            strokeLinecap="round"
          />
        ))}
        <path d={DESKTOP_TRUNK} fill="none" stroke="#3b82f6" strokeOpacity="0.22" strokeWidth="9" strokeLinecap="round" />
        {DESKTOP_NODES.map((n) => (
          <path
            key={`${n.id}-core`}
            id={`sg-p-${n.id}`}
            className="sg-link__core"
            d={n.path}
            fill="none"
            stroke="url(#sg-link)"
            strokeWidth="1.7"
            strokeDasharray="3 8"
            style={{
              animationDuration: `${(n.dur * 2.4).toFixed(1)}s`,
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
          strokeWidth="2.1"
          strokeDasharray="4 8"
        />
        {motion &&
          DESKTOP_NODES.map((n) => (
            <React.Fragment key={`${n.id}-packets`}>
              <Packet pathId={`sg-p-${n.id}`} dur={n.dur} begin={n.begin} size={2.4} halo={8} accent={n.accent} />
              <Packet
                pathId={`sg-p-${n.id}`}
                dur={n.dur}
                begin={n.begin - n.dur * 0.5}
                size={1.8}
                halo={6}
                accent={n.accent}
              />
            </React.Fragment>
          ))}
        {motion &&
          [0, 1].map((i) => (
            <Packet key={`trunk-packet-${i}`} pathId="sg-trunk" dur="2.8" begin={-i * 1.4} size={2.8} halo={9} />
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
          labelY={DESKTOP_HUB.labelY}
        />
        {/* rail junction dock where hub packets hand off to the line */}
        <g className="sg-dock">
          <rect x={DESKTOP_DOCK.x - 16} y={DESKTOP_DOCK.y - 9} width="32" height="18" rx="4" fill="url(#sg-steelBand)" stroke="#67e8f9" strokeOpacity="0.5" strokeWidth="1" />
          {[-8, 0, 8].map((dx, i) => (
            <circle
              key={dx}
              className="sg-dock__led"
              cx={DESKTOP_DOCK.x + dx}
              cy={DESKTOP_DOCK.y}
              r="2"
              fill="#9ff3ff"
              style={{ animationDelay: `${i * -0.45}s` }}
            />
          ))}
          <text className="sg-hud sg-hud--tiny" x={DESKTOP_DOCK.x} y={DESKTOP_DOCK.y + 27} textAnchor="middle">
            LINE SYNC
          </text>
        </g>
      </g>

      {/* Assembly line */}
      <g className="sg-line">
        {/* belt top plane (y 686 → 702) */}
        <rect x="-160" y="686" width="1920" height="16" fill="url(#sg-beltTop)" />
        <rect x="-160" y="686" width="1920" height="1.2" fill="#9bd7ff" opacity="0.45" />
        <line
          className="sg-belt__slats"
          x1="0"
          y1="694"
          x2="1600"
          y2="694"
          stroke="#4b93ff"
          strokeOpacity="0.32"
          strokeWidth="8"
          strokeDasharray="2 26"
        />
        <ellipse cx="300" cy="700" rx="270" ry="7" fill="#01050b" opacity="0.55" />
        <ellipse cx="805" cy="700" rx="270" ry="7" fill="#01050b" opacity="0.55" />

        {/* Vehicle: enters from the left, builds at ST-01 → ST-02 → ST-03, exits right */}
        <g
          className="sg-carWrap"
          transform={motion ? `translate(${CAR_X[0]} ${CAR_Y})` : `translate(${DESKTOP_CAR_STOP} ${CAR_Y})`}
        >
          {motion && (
            <>
              <animateTransform
                attributeName="transform"
                type="translate"
                values={CAR_VALUES}
                keyTimes={CAR_KEYTIMES}
                calcMode="spline"
                keySplines={CAR_SPLINES}
                dur={dur}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0;1;1;0;0"
                keyTimes="0;0.015;0.955;0.985;1"
                dur={dur}
                repeatCount="indefinite"
              />
            </>
          )}
          <Vehicle
            motion={motion}
            duration={LOOP_SECONDS}
            windows={CAR_WINDOWS}
            spinRear={SPIN_REAR}
            spinFront={SPIN_FRONT}
            clipId="sg-carClip"
          />
        </g>

        {/* Articulated robot cells */}
        {DESKTOP_ARMS.map((arm) => (
          <RobotArm key={arm.id} arm={arm} motion={motion} duration={LOOP_SECONDS} />
        ))}

        {/* Belt front face — drawn after the arms so pedestal feet tuck behind the line */}
        <rect x="-160" y="702" width="1920" height="42" fill="url(#sg-beltFace)" />
        <rect x="-160" y="702" width="1920" height="1.6" fill="#9bd7ff" opacity="0.55" />
        <rect x="-160" y="702" width="1920" height="5" fill="url(#sg-beltLip)" opacity="0.55" />
        <line
          className="sg-belt__slats sg-belt__slats--slow"
          x1="0"
          y1="718"
          x2="1600"
          y2="718"
          stroke="#60a5fa"
          strokeOpacity="0.24"
          strokeWidth="5"
          strokeDasharray="10 42"
        />
        {DESKTOP_ROLLERS.map((x) => (
          <circle key={x} cx={x} cy="711" r="4.4" fill="#0a1628" stroke="#3a5a80" strokeOpacity="0.5" strokeWidth="1.2" />
        ))}
        <rect x="-160" y="738" width="1920" height="2" fill="#9bd7ff" opacity="0.14" />
        <rect x="-160" y="740" width="1920" height="5" fill="#02060c" />

        {/* Station markers with activity lights synced to the car holds */}
        {STATIONS.map((st, i) => {
          const pulse = windowPulse(STATION_HOLDS[i]);
          return (
            <g key={st.id} className="sg-station">
              <line x1={st.x} y1="704" x2={st.x} y2="740" stroke="#60a5fa" strokeOpacity="0.22" strokeWidth="1" />
              <circle cx={st.x} cy="714" r="3" fill="#67e8f9" opacity={motion ? undefined : 0.55}>
                {motion && (
                  <animate
                    attributeName="opacity"
                    values={pulse.values}
                    keyTimes={pulse.keyTimes}
                    dur={dur}
                    repeatCount="indefinite"
                  />
                )}
              </circle>
              <circle cx={st.x} cy="714" r="7" fill="none" stroke="#67e8f9" strokeOpacity="0.35" strokeWidth="1" />
              <text className="sg-hud sg-station__label" x={st.x} y="732" textAnchor="middle">
                {st.id} · {st.name}
              </text>
            </g>
          );
        })}

        {/* Line annotations */}
        <g className="sg-hudGroup">
          <path d="M 96 664 L 101 669 L 96 674 L 91 669 Z" fill="none" stroke="#86a6cf" strokeOpacity="0.7" strokeWidth="1" />
          <text className="sg-hud" x="110" y="672.5">
            LINE 04 · FINAL ASSEMBLY
          </text>
          <text className="sg-hud sg-hud--tiny" x="110" y="686" opacity="0.7">
            TAKT 40.0s · 3 ROBOT CELLS · 6 SUPPLIER DOMAINS
          </text>
        </g>
      </g>

      {/* Foreground: overhead optical scan carriage */}
      {motion && (
        <g className="sg-scanner">
          <animateTransform
            attributeName="transform"
            type="translate"
            values="465 0;465 0;1105 0;1105 0"
            keyTimes={`0;${scan[0]};${scan[1]};1`}
            calcMode="spline"
            keySplines="0 0 1 1;0.42 0 0.3 1;0 0 1 1"
            dur={dur}
            repeatCount="indefinite"
          />
          <g opacity="0">
            <animate
              attributeName="opacity"
              values="0;0;1;1;0;0"
              keyTimes={`0;${scan[0]};${(scan[0] + 0.004).toFixed(4)};${(scan[1] - 0.008).toFixed(4)};${scan[1]};1`}
              dur={dur}
              repeatCount="indefinite"
            />
            <rect x="-24" y="488" width="48" height="15" rx="3.5" fill="url(#sg-steelBand)" stroke="#4a6c92" strokeWidth="0.9" />
            <rect x="-16" y="499.4" width="32" height="2.4" rx="1.2" fill="#9ff3ff" />
            <circle cx="-14" cy="504" r="2.4" fill="#0a1626" stroke="#5d7fa6" strokeWidth="0.8" />
            <circle cx="14" cy="504" r="2.4" fill="#0a1626" stroke="#5d7fa6" strokeWidth="0.8" />
            <rect x="-2.6" y="503" width="5.2" height="23" fill="#1c3048" />
            <path d="M -19 524 H 19 L 13 540 H -13 Z" fill="url(#sg-steelBand)" stroke="#4a6c92" strokeWidth="0.8" />
            <rect x="-8" y="536.5" width="16" height="4" rx="2" fill="#e8fdff" />
            <ellipse cx="0" cy="540" rx="32" ry="10" fill="url(#sg-glowCyan)" opacity="0.62" />
            <polygon points="-12,541 12,541 44,701 -44,701" fill="url(#sg-scanBeam)" opacity="0.5" />
            <line x1="0" y1="541" x2="0" y2="701" stroke="#c9f9ff" strokeWidth="1.2" opacity="0.85" />
          </g>
        </g>
      )}

      {/* Foreground: welding / laser sparks at the tool tips */}
      {motion &&
        DESKTOP_SPARKS.map((spark, i) => (
          <SparkBurst key={i} {...spark} motion={motion} duration={LOOP_SECONDS} />
        ))}

      {/* Foreground: atmosphere */}
      {motion && (
        <g className="sg-atmos" pointerEvents="none">
          {BOKEH.map((b, i) => (
            <circle
              key={i}
              className="sg-bokeh"
              cx={b.x}
              cy={b.y}
              r={b.r}
              fill={b.warm ? "url(#sg-glowWarm)" : "url(#sg-glowBlue)"}
              opacity="0.16"
              style={{ animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }}
            />
          ))}
          {dust.map((d, i) => (
            <circle
              key={i}
              className="sg-dust"
              cx={d.x}
              cy={d.y}
              r={d.r}
              fill={d.warm ? "#ffd9a3" : "#bfe2ff"}
              opacity="0.5"
              style={{
                animationDuration: `${d.dur}s`,
                animationDelay: `${d.delay}s`,
                "--sg-dx": `${d.dx}px`,
                "--sg-dy": `${d.dy}px`,
              }}
            />
          ))}
        </g>
      )}

      {/* Lens vignette */}
      <rect x="-200" y="-10" width="2000" height="930" fill="url(#sg-vignette)" pointerEvents="none" />
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/* Mobile hero: supplier network feeding the assembly hub               */
/* ------------------------------------------------------------------ */

const HERO_LAMPS = [
  { x: 92, warm: true, sweep: -1, dur: 13 },
  { x: 388, warm: false, sweep: 1, dur: 16 },
];

const HERO_TRUSS = (() => {
  let d = "M -10 18 H 490 M -10 27 H 490";
  for (let x = -18; x < 490; x += 34) d += ` M ${x} 18 L ${x + 17} 27 L ${x + 34} 18`;
  return d;
})();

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
      <rect x="-10" y="-10" width="500" height="230" fill="url(#sg-heroBg)" />
      <ellipse cx="120" cy="42" rx="170" ry="96" fill="url(#sg-hazeWarm)" opacity="0.85" />
      <ellipse cx="350" cy="140" rx="190" ry="108" fill="url(#sg-haze)" opacity="0.9" />

      {/* far factory skyline */}
      <g fill="#0c1e35" opacity="0.85">
        <path d="M -10 210 V 186 H 34 V 172 H 72 V 190 H 110 V 176 H 148 V 192 H 188 V 180 H 220 V 196 H 258 V 178 H 298 V 192 H 338 V 174 H 380 V 188 H 418 V 176 H 460 V 190 H 490 V 210 Z" />
      </g>
      <g fill="#f5b56b" opacity="0.35">
        <rect x="44" y="182" width="8" height="2" />
        <rect x="122" y="186" width="8" height="2" />
        <rect x="310" y="186" width="8" height="2" />
        <rect x="428" y="184" width="8" height="2" />
      </g>

      {/* skylight truss + duct */}
      <path d={HERO_TRUSS} fill="none" stroke="#3a5a80" strokeOpacity="0.34" strokeWidth="1.1" />
      <rect x="-10" y="34" width="500" height="4" fill="#12263f" opacity="0.8" />

      {/* twin high-bay lamps: one warm, one cool, with slow sweeping cones */}
      {HERO_LAMPS.map((lamp, i) => (
        <g key={lamp.x}>
          {motion && (
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                values={`${lamp.sweep * -7} ${lamp.x} 48;${lamp.sweep * 7} ${lamp.x} 48;${lamp.sweep * -7} ${lamp.x} 48`}
                keyTimes="0;0.5;1"
                calcMode="spline"
                keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
                dur={`${lamp.dur}s`}
                begin={`${i * -4}s`}
                repeatCount="indefinite"
              />
              <polygon
                points={`${lamp.x - 5},48 ${lamp.x + 5},48 ${lamp.x + 84},210 ${lamp.x - 84},210`}
                fill={lamp.warm ? "url(#sg-sweepWarm)" : "url(#sg-sweepCool)"}
                opacity="0.85"
              />
            </g>
          )}
          <g className="sg-beam" style={{ animationDelay: `${i * -2.2}s`, animationDuration: `${lamp.dur}s` }}>
            <polygon
              points={`${lamp.x - 9},48 ${lamp.x + 9},48 ${lamp.x + 140},210 ${lamp.x - 140},210`}
              fill={lamp.warm ? "url(#sg-beamWarm)" : "url(#sg-beamCool)"}
            />
          </g>
          <ellipse cx={lamp.x} cy="48" rx="58" ry="18" fill="url(#sg-glowWhite)" opacity={lamp.warm ? 0.28 : 0.36} />
          <rect x={lamp.x - 21} y="38" width="42" height="6" rx="2.4" fill="#081524" stroke="#2e4c6e" strokeWidth="0.8" />
          <rect x={lamp.x - 16} y="43.4" width="32" height="3.4" rx="1.7" fill={lamp.warm ? "url(#sg-lampWarm)" : "url(#sg-lampCool)"} />
        </g>
      ))}

      {/* drifting motes */}
      {motion && (
        <g pointerEvents="none">
          {[54, 118, 164, 208, 262, 316, 372, 438].map((x, i) => (
            <circle
              key={x}
              className="sg-dust"
              cx={x}
              cy={96 + ((i * 37) % 68)}
              r={i % 2 === 0 ? 1.2 : 0.9}
              fill={i % 3 === 0 ? "#ffd9a3" : "#bfe2ff"}
              opacity="0.45"
              style={{
                animationDuration: `${9 + (i % 4) * 2.2}s`,
                animationDelay: `${-i * 2.3}s`,
                "--sg-dx": `${i % 2 === 0 ? 8 : -8}px`,
                "--sg-dy": "-12px",
              }}
            />
          ))}
        </g>
      )}

      {/* Supplier network: 6 domains → assembly hub (exactly one packet per link) */}
      <g className="sg-network">
        {MOBILE_NODES.map((n) => (
          <path
            key={`${n.id}-glow`}
            d={n.path}
            fill="none"
            stroke={n.accent}
            strokeOpacity="0.1"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        ))}
        <path d={MOBILE_TRUNK} fill="none" stroke="#3b82f6" strokeOpacity="0.22" strokeWidth="8" strokeLinecap="round" />
        {MOBILE_NODES.map((n) => (
          <path
            key={`${n.id}-core`}
            id={`sg-p-${n.id}`}
            className="sg-link__core"
            d={n.path}
            fill="none"
            stroke="url(#sg-link)"
            strokeWidth="1.4"
            strokeDasharray="3 7"
            style={{ animationDuration: `${(n.dur * 2.4).toFixed(1)}s` }}
          />
        ))}
        <path
          id="sg-mtrunk"
          className="sg-link__core sg-link__core--trunk"
          d={MOBILE_TRUNK}
          fill="none"
          stroke="url(#sg-link)"
          strokeWidth="1.8"
          strokeDasharray="4 8"
        />
        {motion &&
          MOBILE_NODES.map((n) => (
            <Packet key={`${n.id}-pkt`} pathId={`sg-p-${n.id}`} dur={n.dur} begin={n.begin} size={2.2} halo={7} accent={n.accent} />
          ))}
        {MOBILE_NODES.map((n, i) => (
          <SupplierNode key={n.id} node={n} motion={false} index={i} compact />
        ))}
        <AssemblyHub x={MOBILE_HUB.x} y={MOBILE_HUB.y} size={44} motion={motion} compact feedAngles={MOBILE_FEED_ANGLES} />
      </g>

      {/* bottom fade into the page / top of the card */}
      <rect x="0" y="150" width="480" height="60" fill="url(#sg-heroFade)" opacity="0.9" />
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/* Mobile belt band: compact line with the vehicle, arm and scanner     */
/* ------------------------------------------------------------------ */

export const MobileBelt = memo(function MobileBelt({ motion }) {
  const y = MOBILE_BELT_Y;
  const dur = `${MOBILE_LOOP}s`;
  const scan = MOBILE_WINDOWS.scan;
  const scanSpan = scan[1] - scan[0];

  return (
    <svg
      className="sg-scene sg-scene--belt"
      viewBox="0 0 480 160"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs />
      <rect x="-10" y="-10" width="500" height="180" fill="url(#sg-beltBg)" />

      {/* floor glow pools + perspective hints */}
      <ellipse cx="104" cy={y + 32} rx="186" ry="24" fill="url(#sg-glowWarm)" opacity="0.42" />
      <ellipse cx="264" cy={y + 36} rx="210" ry="22" fill="url(#sg-glowBlue)" opacity="0.62" />
      {[66, 150, 250, 344, 428].map((x) => (
        <line
          key={x}
          x1={x}
          y1={y + 26}
          x2={x + (x - 240) * 0.32}
          y2="162"
          stroke="#60a5fa"
          strokeOpacity="0.09"
          strokeWidth="1"
        />
      ))}

      {/* overhead optical rail + traveling scanner */}
      <line x1="22" y1="15" x2="334" y2="15" stroke="#0a1728" strokeWidth="3.6" strokeLinecap="round" />
      <line x1="22" y1="13.8" x2="334" y2="13.8" stroke="#3a5a80" strokeOpacity="0.6" strokeWidth="0.8" />
      <line x1="22" y1="16.6" x2="334" y2="16.6" stroke="#67e8f9" strokeOpacity="0.22" strokeWidth="0.6" />
      {[48, 318].map((x) => (
        <line key={x} x1={x} y1="-4" x2={x} y2="13" stroke="#2b4767" strokeOpacity="0.5" strokeWidth="1.2" />
      ))}
      {motion && (
        <g>
          <animateTransform
            attributeName="transform"
            type="translate"
            values="40 0;40 0;296 0;296 0"
            keyTimes={`0;${scan[0]};${scan[1]};1`}
            calcMode="spline"
            keySplines="0 0 1 1;0.42 0 0.3 1;0 0 1 1"
            dur={dur}
            repeatCount="indefinite"
          />
          <g opacity="0">
            <animate
              attributeName="opacity"
              values="0;0;1;1;0;0"
              keyTimes={`0;${scan[0]};${(scan[0] + scanSpan * 0.08).toFixed(4)};${(scan[1] - scanSpan * 0.16).toFixed(4)};${scan[1]};1`}
              dur={dur}
              repeatCount="indefinite"
            />
            <rect x="-13" y="9" width="26" height="8" rx="2" fill="url(#sg-steelBand)" stroke="#4a6c92" strokeWidth="0.7" />
            <rect x="-9" y="15" width="18" height="1.4" rx="0.7" fill="#9ff3ff" />
            <rect x="-1.6" y="17" width="3.2" height="10" fill="#1c3048" />
            <path d="M -8 27 H 8 L 5.5 34 H -5.5 Z" fill="#27405e" stroke="#4a6c92" strokeWidth="0.6" />
            <rect x="-3.6" y="32.6" width="7.2" height="2" fill="#e8fdff" />
            <polygon points="-5,34.6 5,34.6 20,110 -20,110" fill="url(#sg-scanBeam)" opacity="0.62" />
            <line x1="0" y1="34.6" x2="0" y2="110" stroke="#c9f9ff" strokeWidth="0.9" opacity="0.85" />
          </g>
        </g>
      )}

      {/* floor under the line */}
      <rect x="-10" y="124" width="500" height="46" fill="#03080f" />
      <ellipse cx="150" cy="128" rx="136" ry="8" fill="#010409" opacity="0.6" />
      <line x1="-10" y1="140" x2="490" y2="140" stroke="#f5b56b" strokeOpacity="0.2" strokeWidth="1.2" strokeDasharray="14 10" />
      <line x1="-10" y1="146" x2="490" y2="146" stroke="#f5b56b" strokeOpacity="0.07" strokeWidth="1" />

      {/* belt top plane */}
      <rect x="-10" y={y - 4} width="500" height="6" fill="url(#sg-beltTop)" />
      <rect x="-10" y={y - 4} width="500" height="1" fill="#9bd7ff" opacity="0.45" />
      <line
        className="sg-belt__slats"
        x1="0"
        y1={y - 1}
        x2="480"
        y2={y - 1}
        stroke="#4b93ff"
        strokeOpacity="0.32"
        strokeWidth="3.6"
        strokeDasharray="2 20"
      />

      {/* vehicle */}
      <g transform={motion ? `translate(${MOBILE_CAR_X[0]} ${y})` : `translate(150 ${y})`}>
        {motion && (
          <>
            <animateTransform
              attributeName="transform"
              type="translate"
              values={MOBILE_CAR_VALUES}
              keyTimes={MOBILE_CAR_TIMES.join(";")}
              calcMode="spline"
              keySplines={MOBILE_CAR_SPLINES}
              dur={dur}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0;1;1;0;0"
              keyTimes="0;0.018;0.952;0.982;1"
              dur={dur}
              repeatCount="indefinite"
            />
          </>
        )}
        <g transform="scale(0.5)">
          <Vehicle
            motion={motion}
            duration={MOBILE_LOOP}
            windows={MOBILE_WINDOWS}
            spinRear={SPIN_MOBILE_R}
            spinFront={SPIN_MOBILE_F}
            clipId="sg-carClipM"
          />
        </g>
      </g>

      {/* compact robot arm (same articulated rig as desktop, half scale) */}
      <g transform="translate(4 -241) scale(0.5)">
        <RobotArm arm={MOBILE_ARM_OBJ} motion={motion} duration={MOBILE_LOOP} />
      </g>

      {/* belt front face */}
      <rect x="-10" y={y} width="500" height="18" fill="url(#sg-beltFace)" />
      <rect x="-10" y={y} width="500" height="1.4" fill="#9bd7ff" opacity="0.55" />
      <line
        className="sg-belt__slats"
        x1="0"
        y1={y + 8}
        x2="480"
        y2={y + 8}
        stroke="#4b93ff"
        strokeOpacity="0.36"
        strokeWidth="4"
        strokeDasharray="2 22"
      />
      {[24, 92, 160, 228, 296, 364, 432].map((x) => (
        <circle key={x} cx={x} cy={y + 13} r="2.5" fill="#0a1628" stroke="#3a5a80" strokeOpacity="0.5" strokeWidth="0.8" />
      ))}
      <rect x="-10" y={y + 18} width="500" height="4" fill="#02060c" />

      {/* foreground sparks at the tool tip */}
      {motion &&
        MOBILE_SPARKS.map((spark, i) => (
          <SparkBurst key={i} {...spark} size={spark.size * 0.5} motion={motion} duration={MOBILE_LOOP} />
        ))}
    </svg>
  );
});

export const FactoryScene = memo(function FactoryScene({ motion, compact, tablet = false }) {
  if (!compact) return <DesktopScene motion={motion} tablet={tablet} />;
  return (
    <>
      <MobileHero motion={motion} />
      <MobileBelt motion={motion} />
    </>
  );
});
