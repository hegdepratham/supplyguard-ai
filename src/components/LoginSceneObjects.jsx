import React, { memo } from "react";
import {
  NodeIcon,
  NodePulse,
  Packet,
} from "./LoginSceneParts.jsx";
import {
  LOOP_SECONDS,
  polygonPoints,
  sparkKeyframes,
  partKeyframes,
  gearPath,
} from "./loginSceneData.js";

/* ------------------------------------------------------------------ */
/* Robotic arm                                                         */
/* ------------------------------------------------------------------ */

const DUR = `${LOOP_SECONDS}s`;

function rotateAnim(motion, values, px, py, dur, begin) {
  if (!motion) return null;
  const v = values.map((a) => `${a} ${px} ${py}`).join(";");
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      values={v}
      keyTimes="0;0.5;1"
      calcMode="spline"
      keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
      dur={`${dur}s`}
      begin={`${begin}s`}
      repeatCount="indefinite"
    />
  );
}

export const RobotArm = memo(function RobotArm({ pose, motion }) {
  const { bx, upper, fore, tool, dur, delay, spark } = pose;
  const S = { x: bx, y: 588 };
  const E = { x: bx + 62, y: 486 };
  const W = { x: bx + 150, y: 518 };
  const T = { x: bx + 172, y: 552 };
  const sk = sparkKeyframes(spark);

  return (
    <g className="sg-arm">
      {/* Pedestal + turntable */}
      <path
        d={`M ${bx - 28} 704 L ${bx - 17} 598 H ${bx + 17} L ${bx + 28} 704 Z`}
        fill="url(#sg-armDark)"
        stroke="#243a55"
        strokeWidth="1"
      />
      <rect x={bx - 36} y={686} width="72" height="9" rx="3" fill="#1c3049" stroke="#2c4564" strokeWidth="1" />
      <rect x={bx - 24} y={580} width="48" height="15" rx="7" fill="#223b5a" stroke="#3b5b83" strokeWidth="1.2" />
      <path d={`M ${bx - 15} 588 H ${bx + 15}`} stroke="#0a1626" strokeWidth="2" opacity="0.6" />

      {/* Shoulder group — pivots at S */}
      <g className="sg-arm__upper">
        {rotateAnim(motion, upper, S.x, S.y, dur[0], delay[0])}
        <path
          d={`M ${bx - 12} 592 C ${bx - 26} 548 ${bx + 14} 508 ${bx + 54} 490`}
          fill="none"
          stroke="#3b82f6"
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line x1={S.x} y1={S.y} x2={E.x} y2={E.y} stroke="url(#sg-arm)" strokeWidth="16" strokeLinecap="round" />
        <line x1={S.x - 3.2} y1={S.y - 2} x2={E.x - 3.2} y2={E.y - 2} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
        <line x1={bx + 20} y1={541.5} x2={bx + 32} y2={548.5} stroke="#0e1f35" strokeOpacity="0.55" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx={S.x} cy={S.y} r="19" fill="url(#sg-armDark)" stroke="#7b9cc4" strokeWidth="2" />
        <circle cx={S.x} cy={S.y} r="7.5" fill="#0b1829" stroke="#67e8f9" strokeWidth="1.6" />

        {/* Forearm group — pivots at E */}
        <g className="sg-arm__fore">
          {rotateAnim(motion, fore, E.x, E.y, dur[1], delay[1])}
          <line x1={E.x} y1={E.y} x2={W.x} y2={W.y} stroke="url(#sg-arm)" strokeWidth="12.5" strokeLinecap="round" />
          <line x1={E.x + 1.2} y1={E.y - 3.4} x2={W.x + 1.2} y2={W.y - 3.4} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx={E.x} cy={E.y} r="15" fill="#1a2d47" stroke="#7ea0c8" strokeWidth="2.2" />
          <circle cx={E.x} cy={E.y} r="5.5" fill="#b5cce8" opacity="0.92" />

          {/* Wrist + tool — pivots at W */}
          <g className="sg-arm__tool">
            {rotateAnim(motion, tool, W.x, W.y, dur[2], delay[2])}
            <line x1={W.x} y1={W.y} x2={T.x} y2={T.y} stroke="url(#sg-arm)" strokeWidth="6.5" strokeLinecap="round" />
            <circle cx={W.x + 8} cy={W.y + 12} r="5.2" fill="#1a2d47" stroke="#7ea0c8" strokeWidth="1.6" />
            <circle cx={W.x} cy={W.y} r="12" fill="#1a2d47" stroke="#7ea0c8" strokeWidth="2.2" />
            <circle cx={W.x} cy={W.y} r="4.2" fill="#b5cce8" opacity="0.92" />
            <circle cx={T.x} cy={T.y} r="3.4" fill="#e0f7ff" />
            <circle className="sg-arm__glow" cx={T.x} cy={T.y} r="15" fill="url(#sg-glowCyan)" />
            <g className="sg-arm__spark" opacity={motion ? 0 : 0.3}>
              {motion && (
                <animate
                  attributeName="opacity"
                  values={sk.values}
                  keyTimes={sk.keyTimes}
                  dur={DUR}
                  repeatCount="indefinite"
                />
              )}
              <path
                d="M 0 -13 L 1.9 -2.4 L 11 -5.5 L 3.2 0 L 11 5.5 L 1.9 2.4 L 0 14 L -1.9 2.4 L -11 5.5 L -3.2 0 L -11 -5.5 L -1.9 -2.4 Z"
                fill="#e6fbff"
              />
              <circle cx="9" cy="-9" r="1.4" fill="#a5f3fc" />
              <circle cx="-10" cy="7" r="1.2" fill="#a5f3fc" />
              <circle cx="7" cy="11" r="1.1" fill="#a5f3fc" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* Vehicle chassis on the belt                                         */
/* ------------------------------------------------------------------ */

function Wheel({ cx, mirror }) {
  return (
    <g transform={`translate(${cx} -36) scale(${mirror ? -1 : 1} 1)`}>
      <circle r="35" fill="#060d18" stroke="#22374f" strokeWidth="2" />
      <circle r="27" fill="none" stroke="#102034" strokeWidth="2" strokeDasharray="3 4" />
      <circle r="20.5" fill="#0c1929" stroke="url(#sg-rim)" strokeWidth="3" />
      {[0, 72, 144, 216, 288].map((a) => (
        <line
          key={a}
          x1="0"
          y1="0"
          x2="0"
          y2="-19"
          stroke="#a7c0de"
          strokeWidth="2.4"
          strokeLinecap="round"
          transform={`rotate(${a})`}
        />
      ))}
      <circle r="5.2" fill="url(#sg-rim)" />
    </g>
  );
}

export const Chassis = memo(function Chassis({ motion, duration = LOOP_SECONDS }) {
  const wheels = partKeyframes([0.17, 0.205]);
  const glass = partKeyframes([0.41, 0.445]);
  const lights = partKeyframes([0.65, 0.685]);

  const fade = (k) =>
    motion ? (
      <animate
        attributeName="opacity"
        values={k.values}
        keyTimes={k.keyTimes}
        dur={`${duration}s`}
        repeatCount="indefinite"
      />
    ) : null;

  return (
    <g className="sg-car">
      <ellipse cx="0" cy="3" rx="214" ry="10" fill="#02060d" opacity="0.6" />

      {/* Wheels (mounted at station 1) */}
      <g className="sg-car__wheels">
        {fade(wheels)}
        <Wheel cx={-128} mirror />
        <Wheel cx={128} />
      </g>

      {/* Body-in-white */}
      <path
        d="M -202 -34
           C -206 -48 -206 -64 -197 -76
           L -180 -82
           C -170 -96 -158 -107 -140 -117
           C -100 -137 -44 -143 8 -143
           C 50 -143 88 -130 124 -102
           C 142 -88 160 -80 184 -74
           C 201 -70 213 -59 215 -45
           C 216 -36 212 -30 206 -28
           L 169 -25
           A 43 43 0 0 0 87 -25
           L -87 -25
           A 43 43 0 0 0 -169 -25
           L -202 -34 Z"
        fill="url(#sg-carPaint)"
        stroke="#dbeafe"
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      <path
        d="M -197 -76 L -180 -82 C -170 -96 -158 -107 -140 -117 C -100 -137 -44 -143 8 -143 C 50 -143 88 -130 124 -102 C 142 -88 160 -80 184 -74"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.6"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M -190 -36 C -100 -30 100 -30 200 -38" fill="none" stroke="#dbeafe" strokeOpacity="0.2" strokeWidth="1.6" />
      <path d="M -87 -25 L 87 -25" stroke="#081422" strokeWidth="3.5" opacity="0.55" />
      {/* Door seams + handles */}
      <path
        d="M -30 -92 C -33 -70 -33 -48 -29 -28 M 54 -92 C 59 -70 59 -48 55 -28"
        fill="none"
        stroke="#0f2035"
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />
      <path d="M -14 -79 H 2 M 66 -79 H 82" stroke="#0d1c30" strokeOpacity="0.6" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M 92 -98 L 108 -101 L 111 -94 L 94 -92 Z" fill="#a9c1de" stroke="#e5f0fd" strokeOpacity="0.4" />
      {/* Rear diffuser hint */}
      <path d="M -198 -42 L -176 -42" stroke="#0c1a2c" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />

      {/* Glazing (fitted at station 2) */}
      <g className="sg-car__glass">
        {fade(glass)}
        <path
          d="M -144 -95 C -112 -118 -56 -134 6 -135 C 44 -135 76 -123 112 -97 L 102 -92 L -138 -92 Z"
          fill="url(#sg-carGlass)"
          stroke="#d3e8ff"
          strokeOpacity="0.4"
          strokeWidth="1"
        />
        <path
          d="M -36 -132 C -33 -118 -30 -104 -28 -92 M 58 -133 C 60 -118 61 -104 62 -92"
          fill="none"
          stroke="#7a96b8"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path d="M -144 -92 L 102 -92" stroke="#e6f1fd" strokeOpacity="0.65" strokeWidth="1.5" />
        <path
          d="M -108 -113 C -70 -127 -24 -132 8 -133"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.35"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>

      {/* Light signature (powered at station 3) */}
      <g className="sg-car__lights">
        {fade(lights)}
        <circle cx="198" cy="-60" r="26" fill="url(#sg-glowCyan)" opacity="0.65" />
        <path d="M 168 -68 C 187 -66 202 -60 211 -50" fill="none" stroke="#c8f6ff" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="-193" cy="-77" r="18" fill="url(#sg-glowRed)" opacity="0.7" />
        <path d="M -202 -73 L -181 -79" fill="none" stroke="#ff8fa0" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* Supplier node                                                       */
/* ------------------------------------------------------------------ */

export const SupplierNode = memo(function SupplierNode({ node, motion, index = 0, compact = false }) {
  const half = compact ? 22 : 28;
  const iconScale = compact ? 0.8 : 1;
  const { x, y } = node;
  const leftSide = node.place === "left";

  return (
    <g className="sg-node">
      {motion && !compact && <NodePulse x={x} y={y} delay={(index % 4) * 1.15} />}
      <rect
        x={x - half}
        y={y - half}
        width={half * 2}
        height={half * 2}
        rx={half * 0.55}
        fill="url(#sg-tile)"
        stroke="#8fc2ff"
        strokeOpacity="0.52"
        strokeWidth="1"
      />
      <rect x={x - half + 4} y={y - half + 1.2} width={half * 2 - 8} height="1.2" rx="0.6" fill="#ffffff" opacity="0.28" />
      <rect
        x={x - half * 0.42}
        y={y + half - 2.6}
        width={half * 0.84}
        height="1.8"
        rx="0.9"
        fill="url(#sg-tileAccent)"
      />
      <g transform={`translate(${x} ${y}) scale(${iconScale})`}>
        <NodeIcon type={node.icon} />
      </g>
      {compact ? (
        <text className="sg-node__label sg-node__label--compact" x={x} y={y + half + 16} textAnchor="middle">
          {node.label}
        </text>
      ) : leftSide ? (
        <>
          <text className="sg-node__tag" x={x - half - 13} y={y - 8} textAnchor="end">
            {node.tag}
          </text>
          <text className="sg-node__label" x={x - half - 13} y={y + 8} textAnchor="end">
            {node.label}
          </text>
          <line x1={x - half - 9} y1={y} x2={x - half} y2={y} stroke="#7fb3f0" strokeOpacity="0.5" strokeWidth="1" />
        </>
      ) : (
        <>
          <text className="sg-node__tag" x={x} y={y - half - 23} textAnchor="middle">
            {node.tag}
          </text>
          <text className="sg-node__label" x={x} y={y - half - 9} textAnchor="middle">
            {node.label}
          </text>
        </>
      )}
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* Assembly hub                                                        */
/* ------------------------------------------------------------------ */

export const AssemblyHub = memo(function AssemblyHub({
  x,
  y,
  size = 72,
  motion,
  label,
  tag,
  labelX,
  labelY,
  compact = false,
}) {
  const hexR = size * 0.58;
  const ringR = size * 0.74;
  const gear = gearPath(10, size * 0.24, size * 0.185, size * 0.07);

  return (
    <g className="sg-hub">
      <circle cx={x} cy={y} r={size * 1.15} fill="url(#sg-glowBlue)" opacity="0.6" />
      {motion && <NodePulse x={x} y={y} delay={0.4} />}
      <circle
        className="sg-hub__ring"
        cx={x}
        cy={y}
        r={ringR}
        fill="none"
        stroke="#60a5fa"
        strokeOpacity="0.5"
        strokeWidth="1.3"
        strokeDasharray="3 9"
      >
        {motion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from={`0 ${x} ${y}`}
            to={`360 ${x} ${y}`}
            dur="70s"
            repeatCount="indefinite"
          />
        )}
      </circle>
      <polygon
        points={polygonPoints(x, y, hexR, 6)}
        fill="url(#sg-hubFill)"
        stroke="#7cc0fb"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon
        points={polygonPoints(x, y, hexR * 0.78, 6)}
        fill="none"
        stroke="#67e8f9"
        strokeOpacity="0.3"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <g fillRule="evenodd" fill="#38bdf8" fillOpacity="0.12" stroke="#c4e6ff" strokeWidth="1.3" strokeLinejoin="round">
        <path d={gear} transform={`translate(${x} ${y})`} />
        {motion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from={`0 ${x} ${y}`}
            to={`360 ${x} ${y}`}
            dur="26s"
            repeatCount="indefinite"
          />
        )}
      </g>
      <circle cx={x} cy={y} r={size * 0.07} fill="#e6fbff" opacity="0.9" />
      {label &&
        (compact ? (
          <text className="sg-node__label sg-node__label--compact" x={x} y={y + hexR + 20} textAnchor="middle">
            {label}
          </text>
        ) : (
          <>
            <text className="sg-hub__label" x={labelX} y={labelY} textAnchor="start">
              {label}
            </text>
            <text className="sg-node__tag" x={labelX} y={labelY + 15} textAnchor="start">
              {tag}
            </text>
          </>
        ))}
    </g>
  );
});

export { Packet };
