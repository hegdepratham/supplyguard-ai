import React, { memo } from "react";
import { gearPath, polygonPoints } from "./loginSceneData.js";

/* Shared gradients. All ids are prefixed with "sg-" to stay namespaced. */
export function SceneDefs() {
  return (
    <defs>
      <linearGradient id="sg-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#b7d6ff" stopOpacity="0.3" />
        <stop offset="0.45" stopColor="#6ea8ff" stopOpacity="0.09" />
        <stop offset="1" stopColor="#6ea8ff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#040b16" />
        <stop offset="0.42" stopColor="#0a1d35" />
        <stop offset="0.72" stopColor="#0f2946" />
        <stop offset="1" stopColor="#050c18" />
      </linearGradient>
      <linearGradient id="sg-tile" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#23456f" stopOpacity="0.96" />
        <stop offset="1" stopColor="#0c2039" stopOpacity="0.96" />
      </linearGradient>
      <linearGradient id="sg-tileAccent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#38bdf8" stopOpacity="0" />
        <stop offset="0.5" stopColor="#67e8f9" stopOpacity="0.9" />
        <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-hubFill" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#2a609e" />
        <stop offset="0.55" stopColor="#143a68" />
        <stop offset="1" stopColor="#0a1d38" />
      </linearGradient>
      <linearGradient id="sg-link" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3b82f6" stopOpacity="0.35" />
        <stop offset="0.6" stopColor="#38bdf8" stopOpacity="0.85" />
        <stop offset="1" stopColor="#67e8f9" />
      </linearGradient>
      <linearGradient id="sg-arm" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#e8f1fc" />
        <stop offset="0.42" stopColor="#93abc8" />
        <stop offset="0.78" stopColor="#45607f" />
        <stop offset="1" stopColor="#263c58" />
      </linearGradient>
      <linearGradient id="sg-armDark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a5273" />
        <stop offset="1" stopColor="#122036" />
      </linearGradient>
      <linearGradient id="sg-column" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#1d3654" />
        <stop offset="0.5" stopColor="#0f2139" />
        <stop offset="1" stopColor="#081426" />
      </linearGradient>
      <linearGradient id="sg-carPaint" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f1f6fd" />
        <stop offset="0.28" stopColor="#bdd0e8" />
        <stop offset="0.62" stopColor="#718cae" />
        <stop offset="1" stopColor="#2a405f" />
      </linearGradient>
      <linearGradient id="sg-carGlass" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#b6e0ff" stopOpacity="0.6" />
        <stop offset="0.55" stopColor="#2f5c8c" stopOpacity="0.72" />
        <stop offset="1" stopColor="#122742" stopOpacity="0.85" />
      </linearGradient>
      <linearGradient id="sg-rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#e6f0fb" />
        <stop offset="1" stopColor="#6e89ab" />
      </linearGradient>
      <linearGradient id="sg-belt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#10213a" />
        <stop offset="0.5" stopColor="#0a1729" />
        <stop offset="1" stopColor="#050c17" />
      </linearGradient>
      <linearGradient id="sg-floor" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0f2744" />
        <stop offset="0.5" stopColor="#091b32" />
        <stop offset="1" stopColor="#040b16" />
      </linearGradient>
      <linearGradient id="sg-leg" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#1b3049" />
        <stop offset="1" stopColor="#0a1728" />
      </linearGradient>
      <radialGradient id="sg-glowCyan" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#cffafe" stopOpacity="0.95" />
        <stop offset="0.3" stopColor="#22d3ee" stopOpacity="0.5" />
        <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowBlue" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#60a5fa" stopOpacity="0.55" />
        <stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowWhite" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#e0f2fe" stopOpacity="0.85" />
        <stop offset="0.4" stopColor="#93c5fd" stopOpacity="0.32" />
        <stop offset="1" stopColor="#93c5fd" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-haze" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#1d4ed8" stopOpacity="0.3" />
        <stop offset="0.6" stopColor="#1e3a8a" stopOpacity="0.08" />
        <stop offset="1" stopColor="#1e3a8a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sg-glowRed" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffb3bd" stopOpacity="0.9" />
        <stop offset="0.4" stopColor="#fb7185" stopOpacity="0.4" />
        <stop offset="1" stopColor="#fb7185" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sg-heroFade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0b2039" stopOpacity="0.9" />
        <stop offset="0.55" stopColor="#0a1c33" stopOpacity="0.55" />
        <stop offset="1" stopColor="#071426" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="sg-beltFade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#071426" stopOpacity="0" />
        <stop offset="0.4" stopColor="#071426" stopOpacity="0.85" />
        <stop offset="1" stopColor="#040b16" stopOpacity="1" />
      </linearGradient>
    </defs>
  );
}

/* Supplier domain glyphs, drawn around (0, 0) in a 24-ish unit box. */
export function NodeIcon({ type }) {
  const stroke = "#a9d4fb";
  const common = {
    fill: "none",
    stroke,
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  switch (type) {
    case "ingot":
      return (
        <g {...common}>
          <path d="M 0 -11 L 10 -5.5 L 10 5.5 L 0 11 L -10 5.5 L -10 -5.5 Z" />
          <path d="M -10 -5.5 L 0 0 L 10 -5.5" />
          <path d="M 0 0 V 11" />
          <path d="M -4.5 -8 L 5 -3" stroke="#67e8f9" strokeOpacity="0.7" />
        </g>
      );
    case "tyre":
      return (
        <g {...common}>
          <circle r="11" />
          <circle r="8" strokeDasharray="2.2 3" strokeWidth="2.2" strokeOpacity="0.85" />
          <circle r="3.6" stroke="#67e8f9" />
          <path d="M -1.6 0 H 1.6 M 0 -1.6 V 1.6" strokeWidth="1.2" />
        </g>
      );
    case "gear":
      return (
        <g {...common}>
          <path d={gearPath(8, 11, 8)} />
          <circle r="3.8" stroke="#67e8f9" />
        </g>
      );
    case "truck":
      return (
        <g {...common}>
          <path d="M -13 6 V -6 H 2 V 6" />
          <path d="M 2 -3 H 8 L 12 1.5 V 6 H 2" />
          <circle cx="-7.5" cy="7" r="2.6" fill="#0a1729" />
          <circle cx="7" cy="7" r="2.6" fill="#0a1729" />
          <path d="M -9 0 H -2" strokeOpacity="0.6" />
        </g>
      );
    case "chip":
      return (
        <g {...common}>
          <rect x="-7" y="-7" width="14" height="14" rx="2.2" />
          <rect x="-2.6" y="-2.6" width="5.2" height="5.2" rx="1" stroke="#67e8f9" />
          <path d="M -3.5 -7 V -11 M 3.5 -7 V -11 M -3.5 7 V 11 M 3.5 7 V 11 M -7 -3.5 H -11 M -7 3.5 H -11 M 7 -3.5 H 11 M 7 3.5 H 11" />
        </g>
      );
    case "shield":
    default:
      return (
        <g {...common}>
          <path d="M 0 -11 L 9 -7 V 0 C 9 6 5 9.5 0 11 C -5 9.5 -9 6 -9 0 V -7 Z" />
          <path d="M -4 0.4 L -1.2 3.4 L 4.6 -2.6" stroke="#67e8f9" strokeWidth="1.9" />
        </g>
      );
  }
}

/* Concentric target rings, used as a static pulse when motion is reduced. */
export function NodePulse({ x, y, delay = 0 }) {
  return (
    <circle
      className="sg-node__ping"
      cx={x}
      cy={y}
      r="34"
      fill="none"
      stroke="#38bdf8"
      strokeWidth="1.3"
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

/* Small luminous packet that rides an SVG path with animateMotion. */
export function Packet({ pathId, dur, begin, size = 2.6, halo = 8.5 }) {
  return (
    <g className="sg-packet">
      <animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" rotate="0">
        <mpath href={`#${pathId}`} />
      </animateMotion>
      <circle r={halo} fill="url(#sg-glowCyan)" />
      <circle r={size} fill="#f0fdff" />
    </g>
  );
}

export const MemoNodeIcon = memo(NodeIcon);
