import React, { memo } from "react";
import { NodeIcon, NodePulse, Packet } from "./LoginSceneParts.jsx";
import {
  CAR_WINDOWS,
  DESKTOP_FEED_ANGLES,
  LOOP_SECONDS,
  fadeInKeyframes,
  gearPath,
  polygonPoints,
  powerKeyframes,
  settleKeyframes,
  solveArm,
} from "./loginSceneData.js";

/* ------------------------------------------------------------------ */
/* Robotic arm — IK choreographed, articulated in three joints         */
/* ------------------------------------------------------------------ */

const TOOL_STYLES = {
  torch: { led: "#ffb765", glow: "url(#sg-glowWarm)" },
  torque: { led: "#7cc4ff", glow: "url(#sg-glowBlue)" },
  laser: { led: "#9ff3ff", glow: "url(#sg-glowCyan)" },
  gripper: { led: "#9ff3ff", glow: "url(#sg-glowCyan)" },
};

function ArmTool({ tool }) {
  const style = TOOL_STYLES[tool] || TOOL_STYLES.torch;
  if (tool === "torque") {
    return (
      <g>
        <rect x="14" y="-5" width="16" height="10" rx="2.5" fill="url(#sg-armDark)" stroke="#5f7d9f" strokeWidth="0.8" />
        <line x1="30" y1="0" x2="44" y2="0" stroke="#b7cce4" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="44.5" cy="0" r="5" fill="#15263c" stroke="#a9c2de" strokeWidth="1.2" />
        <circle cx="44.5" cy="0" r="1.8" className="sg-arm__tip" fill={style.led} />
        <circle cx="44.5" cy="0" r="12" fill={style.glow} opacity="0.55" className="sg-arm__glow" />
      </g>
    );
  }
  if (tool === "laser") {
    return (
      <g>
        <rect x="14" y="-6" width="20" height="12" rx="2.5" fill="url(#sg-armDark)" stroke="#5f7d9f" strokeWidth="0.8" />
        <rect x="18" y="-8" width="4" height="16" rx="1.5" fill="#233b58" />
        <rect x="26" y="-8" width="3" height="16" rx="1.5" fill="#233b58" />
        <circle cx="36" cy="0" r="4" fill="#0a1626" stroke="#9ff3ff" strokeOpacity="0.8" strokeWidth="1.2" />
        <circle cx="37" cy="0" r="1.8" fill="#dffbff" />
        <circle cx="37" cy="0" r="18" fill={style.glow} className="sg-arm__glow" />
      </g>
    );
  }
  if (tool === "gripper") {
    return (
      <g>
        <rect x="14" y="-5" width="14" height="10" rx="2.5" fill="url(#sg-armDark)" stroke="#5f7d9f" strokeWidth="0.8" />
        <path d="M 28 -4 L 38 -8 L 44 -7 M 28 4 L 38 8 L 44 7" fill="none" stroke="#b7cce4" strokeWidth="2" strokeLinecap="round" />
        <circle cx="37" cy="0" r="10" fill={style.glow} opacity="0.6" className="sg-arm__glow" />
      </g>
    );
  }
  /* welding torch */
  return (
    <g>
      <rect x="14" y="-5.5" width="16" height="11" rx="2.6" fill="url(#sg-armDark)" stroke="#5f7d9f" strokeWidth="0.8" />
      <path d="M 30 -3.4 L 42 -1.3 L 42 1.3 L 30 3.4 Z" fill="#2c4564" stroke="#7b9cc4" strokeWidth="0.7" />
      <circle cx="42.5" cy="0" r="2.2" fill="#fff0d6" />
      <circle cx="42.5" cy="0" r="15" fill={style.glow} className="sg-arm__glow" />
    </g>
  );
}

export const RobotArm = memo(function RobotArm({ arm, motion, duration = LOOP_SECONDS }) {
  const { bx, dir, tool, timeline } = arm;
  const sa = solveArm(bx, dir, arm.keys[0].p);
  const dur = `${duration}s`;

  const jointAnim = (tag) => {
    if (!motion) return null;
    const anim = timeline[tag];
    if (!anim) return null;
    return (
      <animateTransform
        attributeName="transform"
        type="rotate"
        values={anim.values}
        keyTimes={timeline.keyTimes}
        calcMode="spline"
        keySplines={anim.splines}
        dur={dur}
        repeatCount="indefinite"
      />
    );
  };

  return (
    <g className="sg-arm" transform={`translate(${bx} 596) scale(${dir} 1)`}>
      {/* Pedestal on the far side of the conveyor */}
      <path d="M -30 138 L -21 40 L -9 22 H 9 L 21 40 L 30 138 Z" fill="url(#sg-armDark)" stroke="#22364f" strokeWidth="0.9" />
      <path d="M -21 40 L -30 138 M 21 40 L 30 138" stroke="#3a5678" strokeOpacity="0.55" strokeWidth="1" />
      <rect x="-34" y="128" width="68" height="12" rx="3" fill="#152740" stroke="#2a435f" strokeWidth="0.9" />
      <rect x="-27" y="34" width="54" height="9" rx="3.5" fill="#1a2e47" stroke="#3a587c" strokeWidth="0.9" />
      {[-24, -12, 0, 12, 24].map((x, i) => (
        <path
          key={x}
          d={`M ${x - 3} 137 L ${x + 4} 130 L ${x + 8} 130 L ${x + 1} 137 Z`}
          fill={i % 2 === 0 ? "#e0a048" : "#0c1626"}
          opacity={i % 2 === 0 ? 0.62 : 0.7}
        />
      ))}
      <path d="M -14 62 C -22 84 -20 104 -10 118" fill="none" stroke="#0c1728" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M 15 54 C 24 74 22 96 13 112" fill="none" stroke="#1e3350" strokeWidth="2.4" strokeLinecap="round" />

      {/* Shoulder joint */}
      <circle r="22" fill="url(#sg-joint)" stroke="#314c6d" strokeWidth="1.1" />
      <circle r="13" fill="#0e1d31" stroke="#5c7c9f" strokeWidth="1.2" />
      <circle r="4.6" fill="#07121f" stroke="#7b9cc4" strokeWidth="1.2" />
      <circle r="1.8" cx="0" cy="-9" fill="#ffb765" opacity="0.9" />

      {/* Upper arm (pivots at shoulder) */}
      <g transform={motion ? undefined : `rotate(${sa[0].toFixed(2)} 0 0)`}>
        {jointAnim("sh")}
        <path d="M 6 -16 C 38 -27 82 -23 119 -12" fill="none" stroke="#0c1a2b" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M 8 -17 C 38 -27 80 -23 115 -13" fill="none" stroke="#42618a" strokeOpacity="0.65" strokeWidth="1" strokeLinecap="round" />
        <path d="M 4 13 C 36 24 78 22 106 15" fill="none" stroke="#101f33" strokeWidth="3" strokeLinecap="round" />
        <path
          d="M 13 -15 C 44 -18 82 -16 108 -11 L 114 0 L 108 11 C 82 16 44 18 13 15 Z"
          fill="url(#sg-armSteel)"
          stroke="#0b1726"
          strokeWidth="0.9"
        />
        <path d="M 20 -10.5 C 48 -12.5 78 -11 102 -7.5" fill="none" stroke="#ffffff" strokeOpacity="0.42" strokeWidth="1.5" strokeLinecap="round" />
        {[38, 58, 78].map((x) => (
          <rect key={x} x={x} y="-3.4" width="11" height="6.8" rx="3.2" fill="#0d1b2d" opacity="0.55" />
        ))}
        <path d="M 18 11.5 L 100 9" stroke="#0b1726" strokeOpacity="0.5" strokeWidth="1.4" />
        <circle cx="88" cy="0" r="3.2" fill="#122033" stroke="#7ea0c8" strokeOpacity="0.7" strokeWidth="0.8" />

        {/* Forearm (pivots at elbow) */}
        <g transform="translate(124 0)">
          <g transform={motion ? undefined : `rotate(${sa[1].toFixed(2)} 0 0)`}>
            {jointAnim("el")}
            <path d="M 6 -11 C 26 -18 54 -16 80 -7" fill="none" stroke="#0c1a2b" strokeWidth="2.8" strokeLinecap="round" />
            <path
              d="M 12 -9.5 C 34 -11 60 -9.5 78 -6.5 L 86 -2.5 L 86 2.5 L 78 6.5 C 60 9.5 34 11 12 9.5 Z"
              fill="url(#sg-armSteel)"
              stroke="#0b1726"
              strokeWidth="0.9"
            />
            <path d="M 18 -6 C 38 -7.5 58 -6.5 76 -4" fill="none" stroke="#ffffff" strokeOpacity="0.42" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="16" y1="11" x2="70" y2="6" stroke="#8fa8c4" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="16" cy="10.5" r="3" fill="#1d334d" stroke="#7e9cc0" strokeWidth="0.8" />
            <circle cx="70" cy="5.8" r="2.4" fill="#1d334d" stroke="#7e9cc0" strokeWidth="0.8" />

            {/* Elbow joint */}
            <circle r="15" fill="url(#sg-joint)" stroke="#314c6d" strokeWidth="1" />
            <circle r="8.2" fill="#0e1d31" stroke="#6283a7" strokeWidth="1" />
            <circle r="2.8" fill="#07121f" stroke="#8fb0d4" strokeWidth="0.8" />
            <circle cx="0" cy="-6.2" r="1.2" fill="#9ff3ff" opacity="0.85" />

            {/* Wrist + tool (pivots at wrist) */}
            <g transform="translate(92 0)">
              <g transform={motion ? undefined : `rotate(${sa[2].toFixed(2)} 0 0)`}>
                {jointAnim("wr")}
                <circle r="10.5" fill="url(#sg-joint)" stroke="#314c6d" strokeWidth="1" />
                <circle r="5" fill="#0e1d31" stroke="#6283a7" strokeWidth="0.9" />
                <circle r="1.7" fill="#07121f" />
                <ArmTool tool={tool} />
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* Vehicle — phased build: platform → chassis → drive → wheels → body  */
/* → cabin → glass → lights → scan                                     */
/* ------------------------------------------------------------------ */

const BODY_OUTLINE =
  "M -238 -52 C -242 -62 -240 -76 -232 -86 L -204 -94 C -192 -96 -178 -98 -166 -100 " +
  "C -140 -130 -108 -148 -76 -150 C -38 -154 22 -154 60 -146 C 96 -136 130 -114 152 -96 " +
  "C 182 -92 214 -84 232 -72 C 241 -66 242 -54 238 -44 C 234 -36 224 -32 212 -32 L 191.8 -32 " +
  "A 46 46 0 0 0 100.2 -32 L -98.2 -32 A 46 46 0 0 0 -189.8 -32 C -210 -33 -228 -38 -238 -52 Z";

function Part({ motion, duration, win, dx = 0, dy = 0, flicker = false, className, children }) {
  if (!motion) return <g className={className}>{children}</g>;
  const k = flicker ? powerKeyframes(win) : fadeInKeyframes(win);
  const t = settleKeyframes(win, dx, dy);
  const dur = `${duration}s`;
  return (
    <g className={className}>
      <animate attributeName="opacity" values={k.values} keyTimes={k.keyTimes} dur={dur} repeatCount="indefinite" />
      <g>
        <animateTransform
          attributeName="transform"
          type="translate"
          values={t.values}
          keyTimes={t.keyTimes}
          calcMode="spline"
          keySplines={t.splines}
          dur={dur}
          repeatCount="indefinite"
        />
        {children}
      </g>
    </g>
  );
}

function Wheel({ cx, motion, duration, spin }) {
  return (
    <g transform={`translate(${cx} -35)`}>
      <circle r="37" fill="url(#sg-tyre)" />
      <circle r="36" fill="none" stroke="#18222e" strokeWidth="2" />
      <circle r="30.5" fill="none" stroke="#1b2634" strokeWidth="1.2" strokeOpacity="0.8" />
      {Array.from({ length: 16 }, (_, i) => (
        <line
          key={i}
          x1="0"
          y1="-34.2"
          x2="0"
          y2="-31.4"
          stroke="#232f3d"
          strokeWidth="1.6"
          transform={`rotate(${i * 22.5})`}
        />
      ))}
      {/* Brake disc + caliper */}
      <circle r="25" fill="#131f2e" stroke="#2c3e55" strokeWidth="1.2" />
      <path d="M 7 -18 A 21 21 0 0 1 19 -9 L 21 4 L 9 6 Z" fill="#c98a3a" opacity="0.9" />
      <circle r="23.5" fill="none" stroke="#1a2738" strokeWidth="1" strokeDasharray="2 3" />

      <g>
        {motion && spin && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values={spin.values}
            keyTimes={spin.keyTimes}
            calcMode="spline"
            keySplines={spin.splines}
            dur={`${duration}s`}
            repeatCount="indefinite"
          />
        )}
        <circle r="23" fill="#0d1826" stroke="url(#sg-rim)" strokeWidth="3" />
        <circle r="18.6" fill="none" stroke="#5d7897" strokeWidth="1" strokeOpacity="0.7" />
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 36})`}>
            <path d="M 4.2 -2.4 L 17.5 -1.5 L 18.6 0 L 17.5 1.5 L 4.2 2.4 Z" fill="url(#sg-rim)" />
          </g>
        ))}
        <circle r="6.4" fill="url(#sg-rim)" stroke="#22364e" strokeWidth="1" />
        <circle r="2.2" fill="#0c1828" />
      </g>
    </g>
  );
}

export const Vehicle = memo(function Vehicle({
  motion,
  duration = LOOP_SECONDS,
  windows = CAR_WINDOWS,
  spinRear,
  spinFront,
  showScan = true,
  clipId = "sg-carClip",
}) {
  const dur = `${duration}s`;
  const scan = windows.scan;
  const scanSpan = scan[1] - scan[0];
  const spinRearArg = spinRear || spinFront;
  const spinFrontArg = spinFront || spinRear;

  return (
    <g className="sg-car">
      {showScan && (
        <defs>
          <clipPath id={clipId}>
            <path d={BODY_OUTLINE} />
          </clipPath>
        </defs>
      )}

      {/* Contact shadow + coloured floor bounce */}
      <ellipse cx="4" cy="4" rx="238" ry="10" fill="#01050b" opacity="0.78" />
      <ellipse cx="0" cy="6" rx="188" ry="6" fill="url(#sg-glowBlue)" opacity="0.32" />

      {/* 1 — Skateboard platform */}
      <g className="sg-car__platform">
        <rect x="-222" y="-44" width="444" height="19" rx="8" fill="url(#sg-platform)" stroke="#3d5a7c" strokeOpacity="0.8" strokeWidth="0.9" />
        <rect x="-204" y="-39.5" width="408" height="3" rx="1.5" fill="url(#sg-battery)" opacity="0.92" />
        {[-168, -108, -48, 12, 72, 132, 186].map((x) => (
          <rect key={x} x={x} y="-38.2" width="18" height="1.6" rx="0.8" fill="#06101d" opacity="0.7" />
        ))}
        <rect x="-168" y="-28" width="48" height="11" rx="3.5" fill="#0a1422" stroke="#31465e" strokeWidth="0.8" />
        <rect x="118" y="-28" width="48" height="11" rx="3.5" fill="#0a1422" stroke="#31465e" strokeWidth="0.8" />
        <circle cx="-221" cy="-34.5" r="2.2" fill="#ffb765" />
        <circle cx="221" cy="-34.5" r="2.2" fill="#ffb765" />
      </g>

      {/* 2 — Structural chassis frame */}
      <Part motion={motion} duration={duration} win={windows.chassis} dy={-9} className="sg-car__chassis">
        <path
          d="M -212 -26 L -212 -66 L -196 -78 L -104 -82 L -78 -96 L 26 -100 L 70 -92 L 142 -88 L 198 -76 L 214 -54 L 210 -26 Z"
          fill="url(#sg-chassis)"
          stroke="#37527a"
          strokeWidth="0.9"
        />
        <path d="M -78 -94 L -74 -36 M 26 -98 L 28 -36" stroke="#28405f" strokeWidth="1.4" />
        <path d="M -70 -44 H 22 M -70 -66 H 24 M 34 -52 H 134 M 34 -72 H 138" stroke="#233a56" strokeOpacity="0.75" strokeWidth="1.2" />
        <path d="M -66 -44 L 20 -66 M -66 -66 L 20 -44 M 36 -54 L 132 -74 M 36 -74 L 132 -54" stroke="#1a2e47" strokeOpacity="0.6" strokeWidth="1" />
        {[-144, 146].map((x) => (
          <g key={x} transform={`translate(${x} -54)`}>
            <circle r="14" fill="#0c192a" stroke="#35506f" strokeWidth="1.2" />
            <circle r="6" fill="#16283e" stroke="#50729a" strokeWidth="1" />
          </g>
        ))}
        <path d="M -198 -78 L -190 -66 M 194 -78 L 188 -64" stroke="#4d6f95" strokeWidth="1.6" strokeLinecap="round" />
      </Part>

      {/* 3 — Powertrain, battery pack and high-voltage loom */}
      <Part motion={motion} duration={duration} win={windows.mech} dy={12} className="sg-car__mech">
        <rect x="-186" y="-72" width="58" height="32" rx="7" fill="#1c314b" stroke="#4a6c92" strokeWidth="1" />
        <rect x="122" y="-74" width="64" height="34" rx="7" fill="#1c314b" stroke="#4a6c92" strokeWidth="1" />
        {[132, 142, 152, 162, 172].map((x) => (
          <line key={x} x1={x} y1="-68" x2={x} y2="-46" stroke="#0e1d31" strokeWidth="2" strokeOpacity="0.8" />
        ))}
        <rect x="-66" y="-62" width="122" height="26" rx="5" fill="#15263d" stroke="#3c587a" strokeWidth="1" />
        <rect x="-58" y="-50" width="106" height="3" rx="1.5" fill="url(#sg-battery)" />
        {[-50, -22, 6, 34].map((x) => (
          <rect key={x} x={x} y="-40" width="20" height="2" rx="1" fill="#ffb765" opacity="0.55" />
        ))}
        <path d="M -128 -58 C -102 -76 -84 -58 -66 -54 M 122 -58 C 96 -74 78 -58 56 -54" fill="none" stroke="#ffb765" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
        <circle cx="-180" cy="-66" r="2.4" fill="#9ff3ff" />
        <circle cx="128" cy="-68" r="2.4" fill="#9ff3ff" />
      </Part>

      {/* 4 — Wheels */}
      <Part motion={motion} duration={duration} win={windows.wheels} dy={15} className="sg-car__wheels">
        <g transform="scale(-1 1)">
          <Wheel cx={144} motion={motion} duration={duration} spin={spinRearArg} />
        </g>
        <Wheel cx={146} motion={motion} duration={duration} spin={spinFrontArg} />
      </Part>

      {/* 5 — Rear body panel */}
      <Part motion={motion} duration={duration} win={windows.bodyRear} dx={-16} className="sg-car__body sg-car__body--rear">
        <path
          d="M -238 -52 C -242 -62 -240 -76 -232 -86 L -204 -94 C -192 -96 -178 -98 -166 -100 C -112 -98 -46 -98 22 -96 L 22 -32 L -98.2 -32 A 46 46 0 0 0 -189.8 -32 C -210 -33 -228 -38 -238 -52 Z"
          fill="url(#sg-carPaintSide)"
          stroke="#e9f3ff"
          strokeOpacity="0.32"
          strokeWidth="0.9"
        />
        <path d="M -98.2 -32 A 46 46 0 0 1 -189.8 -32" fill="none" stroke="#f2f8ff" strokeOpacity="0.5" strokeWidth="1.5" />
        <path d="M -228 -70 C -150 -70 -60 -72 22 -72" fill="none" stroke="#f2f8ff" strokeOpacity="0.3" strokeWidth="1.5" />
        <path d="M -230 -56 C -160 -52 -70 -52 18 -54" fill="none" stroke="#0d1e33" strokeOpacity="0.45" strokeWidth="2" />
        <path d="M 4 -94 C -1 -72 -1 -52 4 -32" fill="none" stroke="#0d1e33" strokeOpacity="0.6" strokeWidth="1.3" />
        <path d="M -34 -82 H -18" stroke="#0d1c30" strokeWidth="3" strokeLinecap="round" />
        <path d="M -34 -83.4 H -18" stroke="#e8f2ff" strokeOpacity="0.3" strokeWidth="0.8" strokeLinecap="round" />
        <rect x="-199" y="-84" width="12" height="6" rx="2" fill="#0f2034" stroke="#e0b070" strokeOpacity="0.75" strokeWidth="1" />
      </Part>

      {/* 6 — Front body panel */}
      <Part motion={motion} duration={duration} win={windows.bodyFront} dx={16} className="sg-car__body sg-car__body--front">
        <path
          d="M 22 -96 C 80 -96 120 -96 152 -96 C 182 -92 214 -84 232 -72 C 241 -66 242 -54 238 -44 C 234 -36 224 -32 212 -32 L 191.8 -32 A 46 46 0 0 0 100.2 -32 L 22 -32 Z"
          fill="url(#sg-carPaintSide)"
          stroke="#e9f3ff"
          strokeOpacity="0.32"
          strokeWidth="0.9"
        />
        <path d="M 100.2 -32 A 46 46 0 0 1 191.8 -32" fill="none" stroke="#f2f8ff" strokeOpacity="0.5" strokeWidth="1.5" />
        <path d="M 22 -72 C 90 -72 160 -74 214 -78" fill="none" stroke="#f2f8ff" strokeOpacity="0.32" strokeWidth="1.5" />
        <path d="M 22 -54 C 100 -50 170 -52 226 -58" fill="none" stroke="#0d1e33" strokeOpacity="0.45" strokeWidth="2" />
        <path d="M 44 -94 C 48 -70 48 -50 44 -32" fill="none" stroke="#0d1e33" strokeOpacity="0.6" strokeWidth="1.3" />
        <path d="M 30 -82 H 46" stroke="#0d1c30" strokeWidth="3" strokeLinecap="round" />
        <path d="M 30 -83.4 H 46" stroke="#e8f2ff" strokeOpacity="0.3" strokeWidth="0.8" strokeLinecap="round" />
        <path d="M 164 -78 L 194 -80" stroke="#0d1e33" strokeOpacity="0.65" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M 166 -79.4 L 192 -81.2" stroke="#e8f2ff" strokeOpacity="0.35" strokeWidth="0.9" strokeLinecap="round" />
        <path d="M 150 -96 C 170 -94 190 -90 206 -84" fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.3" strokeLinecap="round" />
      </Part>

      {/* 7 — Cabin shell with window apertures */}
      <Part motion={motion} duration={duration} win={windows.cabin} dy={-12} className="sg-car__cabin">
        <path
          d="M -152 -98 C -128 -128 -100 -144 -74 -147 C -36 -151 22 -151 58 -144 C 94 -134 124 -114 144 -98 Z"
          fill="#081422"
        />
        <path
          d="M -166 -98 C -140 -130 -108 -148 -76 -150 C -38 -154 22 -154 60 -146 C 96 -136 130 -114 152 -96 L 152 -97 L -166 -98 Z"
          fill="url(#sg-carRoof)"
          fillRule="evenodd"
          stroke="#edf5ff"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <path
          d="M -166 -98 C -140 -130 -108 -148 -76 -150 C -38 -154 22 -154 60 -146 C 96 -136 130 -114 152 -96 L 150 -96 L 150 -100 C 128 -118 94 -137 59 -147 C 22 -155 -38 -155 -76 -151 C -108 -149 -140 -131 -164 -100 Z"
          fill="url(#sg-carRoof)"
          stroke="#edf5ff"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <path
          d="M -162 -98 C -137 -129 -107 -147 -75 -149 C -38 -153 22 -153 59 -145 C 95 -135 128 -114 150 -98 L 150 -100 C 128 -117 94 -137 59 -147 C 22 -155 -38 -155 -76 -151 C -108 -149 -140 -131 -164 -100 Z"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Window aperture trim */}
        <path
          d="M -142 -101 C -122 -124 -98 -138 -72 -142 C -34 -146 18 -146 46 -139 C 76 -131 104 -116 126 -101 Z"
          fill="none"
          stroke="#dbeafe"
          strokeOpacity="0.38"
          strokeWidth="1.4"
        />
        {/* B-pillar */}
        <path d="M -10 -143 L 10 -144 L 12 -99 L -12 -99 Z" fill="#16263c" stroke="#dbeafe" strokeOpacity="0.25" strokeWidth="0.8" />
        {/* Mirror */}
        <path d="M 134 -100 L 152 -104 L 159 -97 L 143 -92 Z" fill="#2c4564" stroke="#e8f2ff" strokeOpacity="0.35" strokeWidth="0.9" />
      </Part>

      {/* 8 — Glazing */}
      <Part motion={motion} duration={duration} win={windows.glass} dy={-9} className="sg-car__glass">
        <path
          d="M -138 -102 C -119 -124 -97 -137 -72 -141 L -13 -143 L -13 -102 Z"
          fill="url(#sg-carGlass)"
          stroke="#d3e8ff"
          strokeOpacity="0.42"
          strokeWidth="1"
        />
        <path
          d="M 13 -143 L 46 -137 C 74 -129 100 -116 121 -102 L 13 -102 Z"
          fill="url(#sg-carGlass)"
          stroke="#d3e8ff"
          strokeOpacity="0.42"
          strokeWidth="1"
        />
        <path d="M -120 -108 C -104 -124 -88 -133 -72 -136" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M 28 -136 C 50 -130 72 -120 90 -110" fill="none" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M -138 -102 L 121 -102" stroke="#e6f1fd" strokeOpacity="0.6" strokeWidth="1.5" />
      </Part>

      {/* 9 — Lighting signature */}
      <Part motion={motion} duration={duration} win={windows.lights} flicker className="sg-car__lights">
        <ellipse cx="214" cy="-70" rx="36" ry="18" fill="url(#sg-glowCyan)" opacity="0.7" />
        <path d="M 186 -80 C 204 -80 224 -74 236 -62 C 236 -56 232 -53 226 -55 C 210 -62 196 -69 184 -75 Z" fill="#e9fdff" />
        <path d="M 200 -78 L 220 -65" stroke="#9ff3ff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
        <ellipse cx="-216" cy="-83" rx="26" ry="12" fill="url(#sg-glowRed)" opacity="0.62" />
        <path d="M -234 -85 C -226 -89 -212 -90 -199 -89 L -197 -82 C -211 -83 -223 -81 -231 -77 Z" fill="#ff98a4" />
        <path d="M -170 -38 H 170" stroke="#7fe6ff" strokeOpacity="0.4" strokeWidth="1.4" strokeLinecap="round" />
      </Part>

      {/* 10 — Quality inspection laser sweep */}
      {motion && showScan && (
        <>
          <g className="sg-car__scan" clipPath={`url(#${clipId})`}>
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="-340 0;-340 0;300 0;300 0"
                keyTimes={`0;${scan[0]};${scan[1]};1`}
                calcMode="spline"
                keySplines="0 0 1 1;0.42 0 0.3 1;0 0 1 1"
                dur={dur}
                repeatCount="indefinite"
              />
              <rect x="-44" y="-160" width="88" height="166" fill="url(#sg-scanSweep)" opacity="0.85" />
            </g>
          </g>
          <g>
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="-238 0;-238 0;238 0;238 0"
                keyTimes={`0;${scan[0]};${scan[1] - scanSpan * 0.15};1`}
                calcMode="spline"
                keySplines="0 0 1 1;0.42 0 0.3 1;0 0 1 1"
                dur={dur}
                repeatCount="indefinite"
              />
              <g opacity="0">
                <animate
                  attributeName="opacity"
                  values={`0;0;0.9;0.9;0;0;0`}
                  keyTimes={`0;${scan[0]};${scan[0] + scanSpan * 0.25};${scan[1] - scanSpan * 0.3};${scan[1]};${Math.min(scan[1] + 0.01, 0.999)};1`}
                  dur={dur}
                  repeatCount="indefinite"
                />
                <rect x="-13" y="-158" width="26" height="158" fill="url(#sg-scanBeam)" opacity="0.6" />
                <line x1="0" y1="-158" x2="0" y2="0" stroke="#b6f7ff" strokeWidth="1.6" />
                <ellipse cx="0" cy="-4" rx="20" ry="4" fill="url(#sg-glowCyan)" opacity="0.8" />
              </g>
            </g>
          </g>
        </>
      )}
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* Supplier station tile                                               */
/* ------------------------------------------------------------------ */

export const SupplierNode = memo(function SupplierNode({ node, motion, index = 0, compact = false, duration }) {
  const half = compact ? 17 : 27;
  const iconScale = compact ? 0.6 : 0.92;
  const { x, y, accent } = node;
  const dur = duration || LOOP_SECONDS;

  return (
    <g className="sg-node">
      {motion && !compact && <NodePulse x={x} y={y} r={25} delay={(index % 4) * 1.15} />}

      {/* Tile body */}
      <rect
        x={x - half - 2}
        y={y - half + 4}
        width={half * 2 + 4}
        height={half * 2 + 2}
        rx={compact ? 11 : 15}
        fill="#02060d"
        opacity="0.45"
      />
      <rect
        x={x - half}
        y={y - half}
        width={half * 2}
        height={half * 2}
        rx={compact ? 10 : 14}
        fill="url(#sg-tile)"
        stroke={accent}
        strokeOpacity="0.5"
        strokeWidth="1"
      />
      <rect
        x={x - half + 5}
        y={y - half + 1.4}
        width={half * 2 - 10}
        height="1.3"
        rx="0.65"
        fill="#ffffff"
        opacity="0.3"
      />
      {/* Domain accent bar */}
      <rect
        x={x - half * 0.46}
        y={y + half - (compact ? 4 : 5)}
        width={half * 0.92}
        height={compact ? 1.6 : 2}
        rx="1"
        fill={accent}
        opacity="0.92"
      />
      {/* Status indicator */}
      <circle
        className="sg-node__led"
        cx={x + half - (compact ? 5 : 7)}
        cy={y - half + (compact ? 5 : 7)}
        r={compact ? 1.5 : 2}
        fill={accent}
        style={{ animationDelay: `${(index % 4) * -0.7}s` }}
      />

      <g transform={`translate(${x} ${y}) scale(${iconScale})`}>
        <NodeIcon type={node.icon} accent={accent} />
      </g>

      {compact ? (
        <>
          <text className="sg-node__label sg-node__label--compact" x={x} y={y + half + 11.5} textAnchor="middle">
            {node.label}
          </text>
        </>
      ) : (
        <>
          <text
            className="sg-node__label"
            x={x + (node.labelDx || 0)}
            y={y + half + 17}
            textAnchor={node.labelAnchor || "middle"}
          >
            {node.label}
          </text>
          <text
            className="sg-node__tag"
            x={x + (node.labelDx || 0)}
            y={y + half + 30}
            textAnchor={node.labelAnchor || "middle"}
          >
            {node.tag}
          </text>
        </>
      )}

      {!compact && motion && (
        <g opacity="0.5">
          <animate
            attributeName="opacity"
            values="0.15;0.65;0.15"
            dur={`${4.2 + (index % 3) * 0.8}s`}
            begin={`${-index * 0.9}s`}
            repeatCount="indefinite"
          />
          <line x1={x - half} y1={y + half + 6} x2={x - half + 10} y2={y + half + 6} stroke={accent} strokeWidth="1" />
          <line x1={x + half - 10} y1={y + half + 6} x2={x + half} y2={y + half + 6} stroke={accent} strokeWidth="1" />
        </g>
      )}
    </g>
  );
});

/* ------------------------------------------------------------------ */
/* Assembly intelligence hub                                           */
/* ------------------------------------------------------------------ */

const HUB_FEEDS = ["#f5b56b", "#7cc4ff", "#67e8f9", "#6ee7b7", "#5eead4", "#fbbf6b"];

export const AssemblyHub = memo(function AssemblyHub({
  x,
  y,
  size = 68,
  motion,
  label,
  tag,
  labelX,
  labelY,
  compact = false,
  feeds = HUB_FEEDS,
  feedAngles = DESKTOP_FEED_ANGLES,
}) {
  const hexR = size * 0.6;
  const ringR = size * 0.78;
  const feedR = size * 0.94;
  const gear = gearPath(10, size * 0.25, size * 0.19, size * 0.072);
  const dur = `${LOOP_SECONDS}s`;

  return (
    <g className="sg-hub">
      <circle className="sg-hub__aura" cx={x} cy={y} r={size * 1.55} fill="url(#sg-glowBlue)" opacity="0.6" />
      {motion && (
        <>
          <NodePulse x={x} y={y} r={size * 0.82} delay={0} />
          <NodePulse x={x} y={y} r={size * 0.82} delay={1.3} />
        </>
      )}

      {/* Outer tracking ring */}
      <circle
        cx={x}
        cy={y}
        r={ringR}
        fill="none"
        stroke="#63c8ff"
        strokeOpacity="0.26"
        strokeWidth="1"
      />
      <g>
        {motion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from={`0 ${x} ${y}`}
            to={`360 ${x} ${y}`}
            dur="78s"
            repeatCount="indefinite"
          />
        )}
        <circle
          cx={x}
          cy={y}
          r={ringR}
          fill="none"
          stroke="#7fd4ff"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeDasharray="3 9"
        />
      </g>
      <g>
        {motion && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from={`360 ${x} ${y}`}
            to={`0 ${x} ${y}`}
            dur="44s"
            repeatCount="indefinite"
          />
        )}
        <circle
          cx={x}
          cy={y}
          r={ringR - 6}
          fill="none"
          stroke="#9ff3ff"
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="22 12 4 12"
        />
      </g>

      {/* Feed indicators — sequential arrival pulse, aligned to link endpoints */}
      {feeds.map((color, i) => {
        const deg = feedAngles[i] ?? -60 + i * 60;
        const a = (deg * Math.PI) / 180;
        const fx = x + Math.cos(a) * feedR;
        const fy = y + Math.sin(a) * feedR;
        return (
          <g key={i} opacity={motion ? undefined : 0.6}>
            <circle cx={fx} cy={fy} r={compact ? 1.8 : 2.6} fill={color} className="sg-hub__feed" style={{ animationDelay: `${i * 0.36}s` }} />
            {motion && !compact && (
              <circle cx={fx} cy={fy} r="7" fill="none" stroke={color} strokeOpacity="0.4" strokeWidth="0.8" className="sg-hub__feedRing" style={{ animationDelay: `${i * 0.36}s` }} />
            )}
          </g>
        );
      })}

      {/* Hex core */}
      <polygon
        points={polygonPoints(x, y, hexR, 6)}
        fill="url(#sg-hubFill)"
        stroke="#8fd4ff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon
        points={polygonPoints(x, y, hexR * 0.8, 6)}
        fill="none"
        stroke="#67e8f9"
        strokeOpacity="0.32"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <g fillRule="evenodd" fill="#38bdf8" fillOpacity="0.14" stroke="#c9e9ff" strokeWidth="1.25" strokeLinejoin="round">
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
      <circle cx={x} cy={y} r={size * 0.085} fill="#effdff" className="sg-hub__core" />
      <circle cx={x} cy={y} r={size * 0.16} fill="none" stroke="#9ff3ff" strokeOpacity="0.45" strokeWidth="1" className="sg-hub__coreRing" />

      {label &&
        (compact ? null : (
          <>
            <line x1={labelX - 88} y1={labelY - 4.5} x2={labelX - 64} y2={labelY - 4.5} stroke="#63c8ff" strokeOpacity="0.4" strokeWidth="1" />
            <line x1={labelX + 64} y1={labelY - 4.5} x2={labelX + 88} y2={labelY - 4.5} stroke="#63c8ff" strokeOpacity="0.4" strokeWidth="1" />
            <text className="sg-hub__label" x={labelX} y={labelY} textAnchor="middle">
              {label}
            </text>
            <text className="sg-node__tag" x={labelX} y={labelY + 15} textAnchor="middle">
              {tag}
            </text>
          </>
        ))}
      {motion && compact && (
        <CirclePulseSmall x={x} y={y} size={size} />
      )}
    </g>
  );
});

function CirclePulseSmall({ x, y, size }) {
  return (
    <circle className="sg-hub__coreRing" cx={x} cy={y} r={size * 0.76} fill="none" stroke="#67e8f9" strokeWidth="0.8" opacity="0.4" />
  );
}

export { Packet };
