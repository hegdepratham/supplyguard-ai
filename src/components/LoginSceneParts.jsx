import React, { memo } from "react";
import { burstKeyframes, gearPath } from "./loginSceneData.js";

/* Shared gradients. All ids are prefixed with "sg-" to stay namespaced. */
export function SceneDefs() {
  return (
    <defs>
      {/* Atmosphere */}
      <linearGradient id="sg-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#02060d" />
        <stop offset="0.3" stopColor="#061224" />
        <stop offset="0.62" stopColor="#0a1d35" />
        <stop offset="0.86" stopColor="#071526" />
        <stop offset="1" stopColor="#03070f" />
      </linearGradient>
      <linearGradient id="sg-beamWarm" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffd9a3" stopOpacity="0.34" />
        <stop offset="0.4" stopColor="#ffb866" stopOpacity="0.1" />
        <stop offset="1" stopColor="#ffb866" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-beamCool" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#cfe8ff" stopOpacity="0.26" />
        <stop offset="0.42" stopColor="#6ea8ff" stopOpacity="0.08" />
        <stop offset="1" stopColor="#6ea8ff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="sg-hazeWarm" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffb15e" stopOpacity="0.2" />
        <stop offset="0.55" stopColor="#c96c22" stopOpacity="0.06" />
        <stop offset="1" stopColor="#c96c22" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-haze" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#2a6fd6" stopOpacity="0.3" />
        <stop offset="0.6" stopColor="#1e3a8a" stopOpacity="0.08" />
        <stop offset="1" stopColor="#1e3a8a" stopOpacity="0" />
      </radialGradient>

      {/* Structure + metal */}
      <linearGradient id="sg-steelV" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#0a1524" />
        <stop offset="0.22" stopColor="#1a2c43" />
        <stop offset="0.5" stopColor="#0e1c2f" />
        <stop offset="0.82" stopColor="#16283e" />
        <stop offset="1" stopColor="#060d18" />
      </linearGradient>
      <linearGradient id="sg-steelH" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#22364f" />
        <stop offset="0.18" stopColor="#132338" />
        <stop offset="0.72" stopColor="#0a1626" />
        <stop offset="1" stopColor="#050b14" />
      </linearGradient>
      <linearGradient id="sg-duct" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b2e45" />
        <stop offset="0.4" stopColor="#0d1a2c" />
        <stop offset="1" stopColor="#060d17" />
      </linearGradient>

      {/* Factory floor + conveyor */}
      <linearGradient id="sg-floor" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0d2138" />
        <stop offset="0.42" stopColor="#081626" />
        <stop offset="1" stopColor="#03070f" />
      </linearGradient>
      <linearGradient id="sg-belt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1c3050" />
        <stop offset="0.16" stopColor="#0e1c31" />
        <stop offset="0.62" stopColor="#081322" />
        <stop offset="1" stopColor="#030810" />
      </linearGradient>
      <linearGradient id="sg-beltLip" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7fb6ff" stopOpacity="0.1" />
        <stop offset="0.35" stopColor="#bfe2ff" stopOpacity="0.55" />
        <stop offset="0.7" stopColor="#8fc6ff" stopOpacity="0.25" />
        <stop offset="1" stopColor="#7fb6ff" stopOpacity="0.08" />
      </linearGradient>
      <linearGradient id="sg-reflect" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7fc4ff" stopOpacity="0.22" />
        <stop offset="1" stopColor="#7fc4ff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-reflectWarm" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffc079" stopOpacity="0.26" />
        <stop offset="1" stopColor="#ffc079" stopOpacity="0" />
      </linearGradient>

      {/* Network + hub */}
      <linearGradient id="sg-tile" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1f3c61" stopOpacity="0.94" />
        <stop offset="0.55" stopColor="#102640" stopOpacity="0.94" />
        <stop offset="1" stopColor="#081727" stopOpacity="0.96" />
      </linearGradient>
      <linearGradient id="sg-hubFill" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#2b64a4" />
        <stop offset="0.55" stopColor="#143a68" />
        <stop offset="1" stopColor="#081a33" />
      </linearGradient>
      <linearGradient id="sg-link" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3b82f6" stopOpacity="0.25" />
        <stop offset="0.65" stopColor="#4fb6ff" stopOpacity="0.7" />
        <stop offset="1" stopColor="#8fe9ff" />
      </linearGradient>

      {/* Robotics */}
      <linearGradient id="sg-armSteel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#dbe8f7" />
        <stop offset="0.28" stopColor="#8fa8c4" />
        <stop offset="0.62" stopColor="#47607e" />
        <stop offset="1" stopColor="#1e3149" />
      </linearGradient>
      <linearGradient id="sg-armDark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2c425d" />
        <stop offset="0.5" stopColor="#16273c" />
        <stop offset="1" stopColor="#08121f" />
      </linearGradient>
      <radialGradient id="sg-joint" cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" stopColor="#c3d6ea" />
        <stop offset="0.35" stopColor="#6c86a4" />
        <stop offset="0.72" stopColor="#2a405b" />
        <stop offset="1" stopColor="#101d2f" />
      </radialGradient>

      {/* Vehicle */}
      <linearGradient id="sg-carPaint" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e8f1fc" />
        <stop offset="0.2" stopColor="#b6cae3" />
        <stop offset="0.46" stopColor="#7290b5" />
        <stop offset="0.7" stopColor="#3d5b82" />
        <stop offset="1" stopColor="#1a2d49" />
      </linearGradient>
      <linearGradient id="sg-carPaintSide" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c9d9ee" />
        <stop offset="0.34" stopColor="#8ca6c6" />
        <stop offset="0.72" stopColor="#4f6d93" />
        <stop offset="1" stopColor="#243a59" />
      </linearGradient>
      <linearGradient id="sg-carRoof" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f2f8ff" />
        <stop offset="0.3" stopColor="#bfd1e8" />
        <stop offset="0.75" stopColor="#7592b6" />
        <stop offset="1" stopColor="#3c587e" />
      </linearGradient>
      <linearGradient id="sg-carGlass" x1="0.1" y1="0" x2="0.6" y2="1">
        <stop offset="0" stopColor="#9fd4ff" stopOpacity="0.62" />
        <stop offset="0.38" stopColor="#35618f" stopOpacity="0.78" />
        <stop offset="0.76" stopColor="#162b46" stopOpacity="0.92" />
        <stop offset="1" stopColor="#0a1626" stopOpacity="0.96" />
      </linearGradient>
      <linearGradient id="sg-platform" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a415e" />
        <stop offset="0.45" stopColor="#142338" />
        <stop offset="1" stopColor="#070f1b" />
      </linearGradient>
      <linearGradient id="sg-chassis" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#263a52" />
        <stop offset="0.5" stopColor="#122135" />
        <stop offset="1" stopColor="#060e19" />
      </linearGradient>
      <linearGradient id="sg-battery" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ffb15e" stopOpacity="0.25" />
        <stop offset="0.5" stopColor="#ffd9a3" stopOpacity="0.95" />
        <stop offset="1" stopColor="#ffb15e" stopOpacity="0.25" />
      </linearGradient>
      <radialGradient id="sg-rim" cx="0.4" cy="0.35" r="0.75">
        <stop offset="0" stopColor="#f2f7fd" />
        <stop offset="0.45" stopColor="#a9bfd8" />
        <stop offset="0.8" stopColor="#58728f" />
        <stop offset="1" stopColor="#2a3f59" />
      </radialGradient>
      <radialGradient id="sg-tyre" cx="0.42" cy="0.36" r="0.7">
        <stop offset="0" stopColor="#1d2733" />
        <stop offset="0.62" stopColor="#0d131c" />
        <stop offset="0.9" stopColor="#070a10" />
        <stop offset="1" stopColor="#0c1118" />
      </radialGradient>
      <linearGradient id="sg-scanBeam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#9ff3ff" stopOpacity="0" />
        <stop offset="0.25" stopColor="#9ff3ff" stopOpacity="0.5" />
        <stop offset="1" stopColor="#67e8f9" stopOpacity="0.12" />
      </linearGradient>
      <linearGradient id="sg-scanSweep" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#9ff3ff" stopOpacity="0" />
        <stop offset="0.5" stopColor="#c9f9ff" stopOpacity="0.3" />
        <stop offset="1" stopColor="#9ff3ff" stopOpacity="0" />
      </linearGradient>

      {/* Light sources */}
      <radialGradient id="sg-glowCyan" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#dffbff" stopOpacity="0.95" />
        <stop offset="0.32" stopColor="#22d3ee" stopOpacity="0.5" />
        <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowBlue" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#60a5fa" stopOpacity="0.55" />
        <stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowWhite" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#f2f8ff" stopOpacity="0.9" />
        <stop offset="0.4" stopColor="#a9cbff" stopOpacity="0.3" />
        <stop offset="1" stopColor="#93c5fd" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowWarm" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#fff0d2" stopOpacity="0.95" />
        <stop offset="0.34" stopColor="#ffb765" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ff9d3c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowRed" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffc2c9" stopOpacity="0.9" />
        <stop offset="0.4" stopColor="#fb7185" stopOpacity="0.42" />
        <stop offset="1" stopColor="#fb7185" stopOpacity="0" />
      </radialGradient>

      {/* Hall structure, lamps, background machinery */}
      <linearGradient id="sg-column" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#050d19" />
        <stop offset="0.28" stopColor="#1a2f4a" />
        <stop offset="0.62" stopColor="#0c1a2e" />
        <stop offset="1" stopColor="#040a14" />
      </linearGradient>
      <linearGradient id="sg-steelBand" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#22374f" />
        <stop offset="0.3" stopColor="#102138" />
        <stop offset="1" stopColor="#050c17" />
      </linearGradient>
      <linearGradient id="sg-farFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#122943" />
        <stop offset="0.55" stopColor="#0b1c32" />
        <stop offset="1" stopColor="#07111f" />
      </linearGradient>
      <linearGradient id="sg-midMachine" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b314c" />
        <stop offset="0.45" stopColor="#0f2036" />
        <stop offset="1" stopColor="#060f1c" />
      </linearGradient>
      <linearGradient id="sg-rail" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a5678" />
        <stop offset="0.35" stopColor="#1a2e48" />
        <stop offset="1" stopColor="#081222" />
      </linearGradient>
      <linearGradient id="sg-sweepWarm" x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0" stopColor="#ffe2b8" stopOpacity="0.42" />
        <stop offset="0.35" stopColor="#ffb866" stopOpacity="0.14" />
        <stop offset="1" stopColor="#ffb866" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-sweepCool" x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0" stopColor="#d7ecff" stopOpacity="0.36" />
        <stop offset="0.4" stopColor="#6ea8ff" stopOpacity="0.12" />
        <stop offset="1" stopColor="#6ea8ff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-lampWarm" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ffb765" stopOpacity="0.25" />
        <stop offset="0.5" stopColor="#fff1d6" />
        <stop offset="1" stopColor="#ffb765" stopOpacity="0.25" />
      </linearGradient>
      <linearGradient id="sg-lampCool" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7dd3fc" stopOpacity="0.25" />
        <stop offset="0.5" stopColor="#eef9ff" />
        <stop offset="1" stopColor="#7dd3fc" stopOpacity="0.25" />
      </linearGradient>
      <linearGradient id="sg-beltTop" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a4568" />
        <stop offset="0.4" stopColor="#152a45" />
        <stop offset="1" stopColor="#0b1a2e" />
      </linearGradient>
      <linearGradient id="sg-beltFace" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#132640" />
        <stop offset="0.2" stopColor="#0b192c" />
        <stop offset="0.8" stopColor="#050d19" />
        <stop offset="1" stopColor="#02060d" />
      </linearGradient>
      <linearGradient id="sg-vignette" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#01040a" stopOpacity="0.62" />
        <stop offset="0.16" stopColor="#01040a" stopOpacity="0" />
        <stop offset="0.82" stopColor="#01040a" stopOpacity="0" />
        <stop offset="1" stopColor="#01040a" stopOpacity="0.58" />
      </linearGradient>
      <linearGradient id="sg-gantryBeam" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7dd3fc" stopOpacity="0" />
        <stop offset="0.5" stopColor="#b9f4ff" stopOpacity="0.5" />
        <stop offset="1" stopColor="#7dd3fc" stopOpacity="0" />
      </linearGradient>

      {/* Mobile fades */}
      <linearGradient id="sg-heroBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#05101f" />
        <stop offset="0.5" stopColor="#07162b" />
        <stop offset="1" stopColor="#04101f" />
      </linearGradient>
      <linearGradient id="sg-heroFade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#081a2f" stopOpacity="0.92" />
        <stop offset="0.62" stopColor="#07162a" stopOpacity="0.55" />
        <stop offset="1" stopColor="#061224" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-beltBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#071426" stopOpacity="0.82" />
        <stop offset="0.45" stopColor="#050f1e" stopOpacity="0.96" />
        <stop offset="1" stopColor="#02060d" />
      </linearGradient>
      <linearGradient id="sg-beltFade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#061224" stopOpacity="0" />
        <stop offset="0.42" stopColor="#061224" stopOpacity="0.85" />
        <stop offset="1" stopColor="#03070f" stopOpacity="1" />
      </linearGradient>
    </defs>
  );
}

/* Supplier domain glyphs, drawn around (0, 0) in a 24-ish unit box. */
export function NodeIcon({ type, accent = "#a9d4fb" }) {
  const stroke = "#c5def8";
  const common = {
    fill: "none",
    stroke,
    strokeWidth: 1.55,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  switch (type) {
    case "ingot":
      return (
        <g {...common}>
          <path d="M 0 -10.5 L 9.5 -5.5 L 9.5 5.5 L 0 10.5 L -9.5 5.5 L -9.5 -5.5 Z" />
          <path d="M -9.5 -5.5 L 0 0 L 9.5 -5.5" strokeOpacity="0.75" />
          <path d="M 0 0 V 10.5" strokeOpacity="0.75" />
          <path d="M -4.5 -7.6 L 4.5 -2.8" stroke={accent} strokeOpacity="0.9" />
        </g>
      );
    case "tyre":
      return (
        <g {...common}>
          <circle r="10.5" stroke={accent} strokeOpacity="0.9" />
          <circle r="7.6" strokeDasharray="2.2 2.8" strokeWidth="2.2" strokeOpacity="0.85" />
          <circle r="3.4" stroke={accent} />
          <path d="M -1.5 0 H 1.5 M 0 -1.5 V 1.5" strokeWidth="1.1" />
        </g>
      );
    case "gear":
      return (
        <g {...common}>
          <path d={gearPath(8, 10.5, 7.6, 3.6)} fillRule="evenodd" fill="#132842" />
          <circle r="3.6" stroke={accent} />
        </g>
      );
    case "truck":
      return (
        <g {...common}>
          <path d="M -12.5 5.5 V -5.5 H 2 V 5.5" />
          <path d="M 2 -2.6 H 7.6 L 11.4 1.4 V 5.5 H 2" />
          <circle cx="-7.2" cy="6.4" r="2.4" fill="#0a1729" />
          <circle cx="6.8" cy="6.4" r="2.4" fill="#0a1729" />
          <path d="M -9 -0.6 H -2" stroke={accent} strokeOpacity="0.85" />
        </g>
      );
    case "chip":
      return (
        <g {...common}>
          <rect x="-6.8" y="-6.8" width="13.6" height="13.6" rx="2.2" />
          <rect x="-2.6" y="-2.6" width="5.2" height="5.2" rx="1" stroke={accent} />
          <path d="M -3.4 -6.8 V -10.5 M 3.4 -6.8 V -10.5 M -3.4 6.8 V 10.5 M 3.4 6.8 V 10.5 M -6.8 -3.4 H -10.5 M -6.8 3.4 H -10.5 M 6.8 -3.4 H 10.5 M 6.8 3.4 H 10.5" />
        </g>
      );
    case "shield":
    default:
      return (
        <g {...common}>
          <path d="M 0 -10.5 L 8.6 -6.8 V 0 C 8.6 5.8 4.8 9 0 10.5 C -4.8 9 -8.6 5.8 -8.6 0 V -6.8 Z" />
          <path d="M -3.8 0.4 L -1.1 3.2 L 4.4 -2.5" stroke={accent} strokeWidth="1.9" />
        </g>
      );
  }
}

/* Expanding ring used as a node heartbeat (CSS animated). */
export function NodePulse({ x, y, delay = 0, r = 28 }) {
  return (
    <circle
      className="sg-node__ping"
      cx={x}
      cy={y}
      r={r}
      fill="none"
      stroke="#6fd8ff"
      strokeWidth="1.1"
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

/* Luminous component packet riding an SVG path with animateMotion. */
export function Packet({ pathId, dur, begin, size = 2.4, halo = 8 }) {
  return (
    <g className="sg-packet">
      <animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" rotate="0">
        <mpath href={`#${pathId}`} />
      </animateMotion>
      <circle r={halo} fill="url(#sg-glowCyan)" />
      <circle r={size} fill="#f2fdff" />
    </g>
  );
}

/* Welding / inspection flash rendered above the vehicle. */
export const SparkBurst = memo(function SparkBurst({ x, y, from, to, kind = "warm", size = 1, motion, duration }) {
  if (!motion) return null;
  const k = burstKeyframes([from, to]);
  const warm = kind === "warm";
  const core = warm ? "#fff3dc" : "#e8fdff";
  const edge = warm ? "#ffb35c" : "#67e8f9";
  const dur = `${duration}s`;
  const streaks = [
    [38, 12, 46, 24],
    [-42, 8, -52, 18],
    [28, -30, 36, -42],
    [-30, 26, -40, 36],
    [10, 40, 14, 54],
    [-8, -40, -12, -52],
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} className="sg-spark">
      <g opacity="0">
        <animate
          attributeName="opacity"
          values={k.values}
          keyTimes={k.keyTimes}
          dur={dur}
          repeatCount="indefinite"
        />
        {/* light pool cast on the chassis beneath the arc */}
        <ellipse cx="0" cy="14" rx="62" ry="14" fill={warm ? "url(#sg-glowWarm)" : "url(#sg-glowCyan)"} opacity="0.55" />
        <circle r="34" fill={warm ? "url(#sg-glowWarm)" : "url(#sg-glowCyan)"} opacity="0.9" />
        {/* flying sparks */}
        <g stroke={edge} strokeWidth="1.5" strokeLinecap="round" opacity="0.9">
          {streaks.map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </g>
        <path
          d="M 0 -13 L 2 -2.6 L 11 -5.6 L 3.2 0 L 11 5.6 L 2 2.6 L 0 14 L -2 2.6 L -11 5.6 L -3.2 0 L -11 -5.6 L -2 -2.6 Z"
          fill={core}
        />
        <circle cx="9" cy="-9" r="1.4" fill={edge} />
        <circle cx="-10" cy="6" r="1.2" fill={edge} />
        <circle cx="7" cy="11" r="1.1" fill={edge} />
        <circle cx="-7" cy="-10" r="1.1" fill={edge} />
        <circle cx="38" cy="20" r="1" fill={core} />
        <circle cx="-50" cy="16" r="0.9" fill={core} />
        <circle cx="13" cy="52" r="0.9" fill={core} />
      </g>
    </g>
  );
});
