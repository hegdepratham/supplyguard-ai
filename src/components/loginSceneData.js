/* Data + choreography for the SupplyGuard AI login factory scene.
   Everything is expressed in SVG viewBox units so the scene is rendered
   declaratively (SMIL + CSS) without any 3D dependency. */

export const LOOP_SECONDS = 40;

/* Easing curves used by SMIL splines. */
export const EASE = "0.42 0 0.18 1";
export const SNAP = "0.16 0.84 0.36 1";
export const OUT = "0.5 0 0.92 0.5";
export const HOLD = "0 0 1 1";

/* ------------------------------------------------------------------ */
/* Orchestration timeline (fractions of the 40 s loop)                 */
/* ------------------------------------------------------------------ */

export const STATIONS = [
  { id: "ST-01", x: 300, name: "CHASSIS + DRIVE" },
  { id: "ST-02", x: 560, name: "BODY + FRAME" },
  { id: "ST-03", x: 805, name: "GLASS + LIGHT" },
];

export const CAR_KEY_TIMES = [0, 0.06, 0.3, 0.335, 0.6, 0.635, 0.87, 0.99, 1];
export const CAR_X = [-430, 300, 300, 560, 560, 805, 805, 2120, 2260];
export const CAR_SPLINES = [
  EASE, // enter the line
  HOLD, // hold at ST-01
  EASE, // ST-01 -> ST-02
  HOLD, // hold at ST-02
  EASE, // ST-02 -> ST-03
  HOLD, // hold at ST-03
  OUT, // accelerate off the line
  HOLD,
].join(";");

/* Fade / settle windows (fractions of the loop) for the vehicle build. */
export const CAR_WINDOWS = {
  chassis: [0.062, 0.096],
  mech: [0.1, 0.134],
  wheels: [0.142, 0.176],
  bodyRear: [0.35, 0.384],
  bodyFront: [0.39, 0.424],
  cabin: [0.452, 0.488],
  glass: [0.666, 0.704],
  lights: [0.716, 0.754],
  scan: [0.756, 0.826],
};

export const DESKTOP_CAR_STOP = 805; // used for the reduced-motion still life

/* ------------------------------------------------------------------ */
/* Desktop scene (viewBox 0 0 1600 900)                                */
/* ------------------------------------------------------------------ */

export const BELT_Y = 700;

/* Network / hub live in the safe window x 580–1000, y 56–450 so they clear
   the intro copy on the left and the glass login card on the right. */
export const DESKTOP_HUB = { x: 830, y: 322, labelX: 830, labelY: 418 };
export const DESKTOP_TRUNK = "M 830 442 C 830 468 842 488 864 499";
export const DESKTOP_DOCK = { x: 868, y: 506 };
export const DESKTOP_RAIL = { y: 506, x1: 452, x2: 1158 };
/* Station hold windows (fractions of the loop) used for status lights. */
export const STATION_HOLDS = [
  [0.062, 0.3],
  [0.336, 0.6],
  [0.636, 0.87],
];

/* Angles (degrees, SVG y-down) of the six hub feed LEDs. They are aligned
   with the end points of the six supplier links so packets land on a LED. */
export const DESKTOP_FEED_ANGLES = [-142.85, -112.17, -74.93, -39, 3.8, 177.1];
export const MOBILE_FEED_ANGLES = [180, -171.6, -128.9, -51.1, -8.4, 0];

export const DESKTOP_NODES = [
  {
    id: "raw",
    label: "Raw materials",
    tag: "STEEL · POLYMERS",
    x: 622,
    y: 140,
    icon: "ingot",
    accent: "#f5b56b",
    path: "M 650 134 C 678 182 730 238 779 283",
    dur: 5.6,
    begin: -0.9,
  },
  {
    id: "engine",
    label: "Engine & mechanical",
    tag: "POWERTRAIN",
    x: 730,
    y: 76,
    icon: "gear",
    accent: "#7cc4ff",
    labelAnchor: "end",
    labelDx: 40,
    path: "M 757 84 C 776 138 792 198 806 263",
    dur: 6.4,
    begin: -3.1,
  },
  {
    id: "electronics",
    label: "Electronics & semiconductors",
    tag: "ECUs · SENSORS",
    x: 886,
    y: 72,
    icon: "chip",
    accent: "#67e8f9",
    path: "M 878 99 C 870 146 860 204 847 260",
    dur: 4.6,
    begin: -1.4,
  },
  {
    id: "quality",
    label: "Quality inspection",
    tag: "PPAP · AUDIT",
    x: 936,
    y: 190,
    icon: "shield",
    accent: "#6ee7b7",
    path: "M 909 198 C 900 234 890 262 880 282",
    dur: 4.3,
    begin: -2.5,
  },
  {
    id: "tyres",
    label: "Tyres & rubber",
    tag: "TREAD · COMPOUND",
    x: 940,
    y: 344,
    icon: "tyre",
    accent: "#5eead4",
    path: "M 913 339 C 906 335 899 331 894 326",
    dur: 4.9,
    begin: -0.4,
  },
  {
    id: "logistics",
    label: "Logistics & transportation",
    tag: "INBOUND FREIGHT",
    x: 606,
    y: 340,
    icon: "truck",
    accent: "#fbbf6b",
    path: "M 633 336 C 676 330 724 326 766 325",
    dur: 5.3,
    begin: -2.0,
  },
];

/* High-bay fixtures: [x, tone, sweep, phase]. tone: "warm" | "cool". */
export const DESKTOP_LAMPS = [
  { x: 168, tone: "warm", sweep: true, phase: 0, dur: 16 },
  { x: 470, tone: "cool", sweep: false, phase: -2.4, dur: 11 },
  { x: 770, tone: "warm", sweep: true, phase: -5.1, dur: 19 },
  { x: 1085, tone: "cool", sweep: false, phase: -1.2, dur: 13 },
  { x: 1410, tone: "warm", sweep: false, phase: -3.3, dur: 15 },
];

export const FLOOR_RAYS = [-380, -140, 90, 320, 550, 780, 1010, 1240, 1470, 1700, 1930, 2160];
export const FLOOR_ROWS = [768, 796, 830, 870];

/* ------------------------------------------------------------------ */
/* Robotic arm choreography                                            */
/* ------------------------------------------------------------------ */

const ARM = { L1: 124, L2: 92, L3: 42, SY: 596 };
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** Two-link IK + wrist pitch. Targets are world viewBox coords: [x, y, phi]. */
export function solveArm(bx, dir, target) {
  const [tx, ty, phiW] = target;
  const lx = dir === 1 ? tx - bx : bx - tx;
  const ly = ty - ARM.SY;
  const phi = (dir === 1 ? phiW : 180 - phiW) * D2R;
  const wx = lx - ARM.L3 * Math.cos(phi);
  const wy = ly - ARM.L3 * Math.sin(phi);
  let d = Math.hypot(wx, wy);
  d = Math.min(Math.max(d, Math.abs(ARM.L1 - ARM.L2) + 0.6), ARM.L1 + ARM.L2 - 0.6);
  const base = Math.atan2(wy, wx);
  const cosB = (ARM.L1 * ARM.L1 + d * d - ARM.L2 * ARM.L2) / (2 * ARM.L1 * d);
  const beta = Math.acos(Math.max(-1, Math.min(1, cosB)));
  const a1 = base - beta;
  const ex = ARM.L1 * Math.cos(a1);
  const ey = ARM.L1 * Math.sin(a1);
  const tx2 = Math.cos(base) * d;
  const ty2 = Math.sin(base) * d;
  const a2 = Math.atan2(ty2 - ey, tx2 - ex) - a1;
  return [a1 * R2D, a2 * R2D, (phi - a1 - a2) * R2D];
}

/** Convert authored tool-space keyframes into SMIL rotate values. Joint
    angles are unwrapped so each joint always takes the shortest path. */
function buildTimeline(bx, dir, keys) {
  const solved = keys.map((k) => solveArm(bx, dir, k.p));
  for (let j = 0; j < 3; j += 1) {
    for (let i = 1; i < solved.length; i += 1) {
      let v = solved[i][j];
      while (v - solved[i - 1][j] > 180) v -= 360;
      while (v - solved[i - 1][j] < -180) v += 360;
      solved[i][j] = v;
    }
  }
  const splines = keys.slice(0, -1).map((k) => k.ease || EASE).join(";");
  const mk = (idx) => ({
    values: solved.map((s) => `${s[idx].toFixed(2)} 0 0`).join(";"),
    splines,
  });
  return {
    keyTimes: keys.map((k) => k.t.toFixed(4)).join(";"),
    sh: mk(0),
    el: mk(1),
    wr: mk(2),
  };
}

/* Parked pose: compact, tool raised above the shoulder toward the line. */
const parkPose = (bx, dir) => [bx + dir * 72, 474, dir === 1 ? -112 : -68];

const RAW_ARMS = [
  {
    /* ST-01 · left arm — MIG welds the structural chassis rails */
    id: "a1",
    bx: 92,
    dir: 1,
    tool: "torch",
    keys: [
      { t: 0, p: parkPose(92, 1) },
      { t: 0.07, p: parkPose(92, 1) },
      { t: 0.086, p: [234, 566, 30] },
      { t: 0.098, p: [256, 602, 55], ease: SNAP },
      { t: 0.104, p: [259, 604, 57], ease: HOLD },
      { t: 0.11, p: [251, 600, 52] },
      { t: 0.116, p: [260, 603, 57] },
      { t: 0.122, p: [252, 600, 52] },
      { t: 0.128, p: [260, 603, 56] },
      { t: 0.144, p: [290, 599, 50] },
      { t: 0.156, p: [294, 602, 53] },
      { t: 0.162, p: [286, 598, 48] },
      { t: 0.168, p: [295, 601, 52] },
      { t: 0.174, p: [287, 598, 49] },
      { t: 0.18, p: [294, 601, 53] },
      { t: 0.2, p: [300, 592, 44] },
      { t: 0.222, p: [300, 592, 44] },
      { t: 0.252, p: [252, 552, 18] },
      { t: 0.292, p: parkPose(92, 1) },
      { t: 1, p: parkPose(92, 1) },
    ],
  },
  {
    /* ST-01 · right arm — multi-spindle torque gun on the front wheel + drive unit */
    id: "a2",
    bx: 500,
    dir: -1,
    tool: "torque",
    keys: [
      { t: 0, p: parkPose(500, -1) },
      { t: 0.08, p: parkPose(500, -1) },
      { t: 0.1, p: [458, 584, 120] },
      { t: 0.146, p: [452, 606, 122] },
      { t: 0.16, p: [444, 634, 120], ease: SNAP },
      { t: 0.166, p: [445, 637, 121], ease: HOLD },
      { t: 0.174, p: [443, 633, 119] },
      { t: 0.182, p: [446, 636, 121] },
      { t: 0.19, p: [444, 634, 120] },
      { t: 0.2, p: [444, 634, 120] },
      { t: 0.216, p: [442, 628, 124] },
      { t: 0.224, p: [438, 629, 122] },
      { t: 0.232, p: [442, 627, 124] },
      { t: 0.24, p: [439, 629, 122] },
      { t: 0.25, p: [442, 628, 124] },
      { t: 0.28, p: [462, 566, 118] },
      { t: 0.302, p: parkPose(500, -1) },
      { t: 1, p: parkPose(500, -1) },
    ],
  },
  {
    /* ST-02 · left arm — rear roof-rail seam welds */
    id: "a3",
    bx: 284,
    dir: 1,
    tool: "torch",
    keys: [
      { t: 0, p: parkPose(284, 1) },
      { t: 0.29, p: parkPose(284, 1) },
      { t: 0.322, p: [390, 514, -6] },
      { t: 0.43, p: [426, 546, 16] },
      { t: 0.456, p: [430, 559, 28] },
      { t: 0.464, p: [432, 562, 30], ease: HOLD },
      { t: 0.47, p: [424, 557, 24] },
      { t: 0.476, p: [434, 561, 30] },
      { t: 0.482, p: [426, 557, 25] },
      { t: 0.488, p: [432, 560, 29] },
      { t: 0.504, p: [478, 543, 26] },
      { t: 0.514, p: [484, 546, 30], ease: HOLD },
      { t: 0.52, p: [476, 542, 25] },
      { t: 0.526, p: [486, 545, 31] },
      { t: 0.532, p: [478, 542, 26] },
      { t: 0.538, p: [484, 545, 30] },
      { t: 0.558, p: [448, 514, -8] },
      { t: 0.594, p: parkPose(284, 1) },
      { t: 1, p: parkPose(284, 1) },
    ],
  },
  {
    /* ST-02 · right arm — front roof / A-pillar seam welds, offset rhythm */
    id: "a4",
    bx: 838,
    dir: -1,
    tool: "torch",
    keys: [
      { t: 0, p: parkPose(838, -1) },
      { t: 0.32, p: parkPose(838, -1) },
      { t: 0.345, p: [752, 512, 158] },
      { t: 0.442, p: [700, 552, 140] },
      { t: 0.462, p: [676, 569, 140] },
      { t: 0.47, p: [673, 572, 142], ease: HOLD },
      { t: 0.476, p: [666, 568, 137] },
      { t: 0.482, p: [675, 571, 142] },
      { t: 0.488, p: [668, 568, 138] },
      { t: 0.494, p: [674, 571, 141] },
      { t: 0.512, p: [632, 548, 138] },
      { t: 0.52, p: [628, 551, 140], ease: HOLD },
      { t: 0.526, p: [620, 547, 134] },
      { t: 0.532, p: [630, 550, 140] },
      { t: 0.538, p: [622, 547, 135] },
      { t: 0.544, p: [628, 550, 139] },
      { t: 0.566, p: [690, 516, 162] },
      { t: 0.598, p: parkPose(838, -1) },
      { t: 1, p: parkPose(838, -1) },
    ],
  },
  {
    /* ST-03 · precision arm — glazing seat + optical light-blade calibration */
    id: "a5",
    bx: 548,
    dir: 1,
    tool: "laser",
    keys: [
      { t: 0, p: parkPose(548, 1) },
      { t: 0.6, p: parkPose(548, 1) },
      { t: 0.632, p: [628, 524, -4] },
      { t: 0.678, p: [652, 578, 26] },
      { t: 0.7, p: [672, 564, 32], ease: SNAP },
      { t: 0.708, p: [674, 566, 34], ease: HOLD },
      { t: 0.716, p: [664, 560, 27] },
      { t: 0.724, p: [676, 565, 33] },
      { t: 0.732, p: [666, 560, 28] },
      { t: 0.744, p: [694, 554, 24] },
      { t: 0.752, p: [704, 549, 26], ease: HOLD },
      { t: 0.76, p: [696, 552, 21] },
      { t: 0.768, p: [706, 548, 27] },
      { t: 0.776, p: [698, 551, 22] },
      { t: 0.79, p: [722, 547, 24] },
      { t: 0.8, p: [730, 545, 26] },
      { t: 0.808, p: [722, 543, 22] },
      { t: 0.816, p: [730, 545, 26] },
      { t: 0.842, p: [682, 522, 0] },
      { t: 0.868, p: parkPose(548, 1) },
      { t: 1, p: parkPose(548, 1) },
    ],
  },
];

export const DESKTOP_ARMS = RAW_ARMS.map((arm) => ({
  ...arm,
  timeline: buildTimeline(arm.bx, arm.dir, arm.keys),
}));

/* Welding / laser glints rendered in the foreground layer (after the car and
   arms) so the light always reads on top of the vehicle surface. */
export const DESKTOP_SPARKS = [
  { x: 258, y: 602, from: 0.1, to: 0.132, kind: "warm", size: 1 },
  { x: 292, y: 600, from: 0.158, to: 0.184, kind: "warm", size: 0.85 },
  { x: 443, y: 631, from: 0.163, to: 0.195, kind: "warm", size: 0.72 },
  { x: 440, y: 628, from: 0.22, to: 0.246, kind: "warm", size: 0.62 },
  { x: 430, y: 560, from: 0.46, to: 0.49, kind: "warm", size: 0.9 },
  { x: 482, y: 544, from: 0.512, to: 0.54, kind: "warm", size: 0.8 },
  { x: 672, y: 570, from: 0.464, to: 0.496, kind: "warm", size: 0.9 },
  { x: 624, y: 549, from: 0.516, to: 0.546, kind: "warm", size: 0.8 },
  { x: 672, y: 563, from: 0.7, to: 0.738, kind: "cool", size: 0.72 },
  { x: 703, y: 551, from: 0.752, to: 0.782, kind: "cool", size: 0.68 },
  { x: 728, y: 545, from: 0.796, to: 0.822, kind: "cool", size: 0.66 },
];

/* ------------------------------------------------------------------ */
/* Mobile scenes: compact hero strip (480 x 210) + belt band (480 x 160) */
/* ------------------------------------------------------------------ */

export const MOBILE_HUB = { x: 240, y: 140 };
export const MOBILE_TRUNK = "M 240 182 C 240 196 242 208 244 224";

export const MOBILE_NODES = [
  {
    id: "m-raw",
    label: "Materials",
    x: 54,
    y: 126,
    icon: "ingot",
    accent: "#f5b56b",
    path: "M 71 132 C 110 144 152 144 199 140",
    dur: 5.2,
    begin: -0.5,
  },
  {
    id: "m-engine",
    label: "Engine",
    x: 112,
    y: 84,
    icon: "gear",
    accent: "#7cc4ff",
    path: "M 129 90 C 150 106 176 122 199 134",
    dur: 4.8,
    begin: -1.5,
  },
  {
    id: "m-elec",
    label: "Electronics",
    x: 188,
    y: 76,
    icon: "chip",
    accent: "#67e8f9",
    path: "M 205 88 C 210 94 212 101 214 108",
    dur: 4.3,
    begin: -2.4,
  },
  {
    id: "m-quality",
    label: "Quality",
    x: 292,
    y: 76,
    icon: "shield",
    accent: "#6ee7b7",
    path: "M 275 88 C 270 94 268 101 266 108",
    dur: 4.6,
    begin: -3.2,
  },
  {
    id: "m-tyres",
    label: "Tyres",
    x: 368,
    y: 84,
    icon: "tyre",
    accent: "#5eead4",
    path: "M 351 90 C 330 106 304 122 281 134",
    dur: 5.0,
    begin: -1.9,
  },
  {
    id: "m-logistics",
    label: "Logistics",
    x: 426,
    y: 126,
    icon: "truck",
    accent: "#fbbf6b",
    path: "M 409 132 C 370 144 328 144 281 140",
    dur: 5.5,
    begin: -0.9,
  },
];

export const MOBILE_BELT_Y = 110;
export const MOBILE_LOOP = 32;
export const MOBILE_CAR_TIMES = [0, 0.06, 0.86, 0.975, 1];
export const MOBILE_CAR_X = [-230, 150, 150, 620, 700];
export const MOBILE_CAR_SPLINES = [EASE, HOLD, OUT, HOLD].join(";");

/* Compact build windows for the 32 s mobile belt loop. */
export const MOBILE_WINDOWS = {
  chassis: [0.066, 0.1],
  mech: [0.106, 0.14],
  wheels: [0.146, 0.18],
  bodyRear: [0.3, 0.334],
  bodyFront: [0.34, 0.374],
  cabin: [0.384, 0.42],
  glass: [0.5, 0.54],
  lights: [0.556, 0.6],
  scan: [0.61, 0.73],
};

/* The mobile arm lives in the same local coordinate system as the desktop
   arms (shoulder at y = 596, belt at y = 700) and is scaled 0.5x into the
   band, translated so the shoulder sits at (4, 57) with the belt at y = 110. */
const MOBILE_PARK = [70, 560, -95];
export const MOBILE_ARM = {
  bx: 0,
  dir: 1,
  tool: "torch",
  keys: [
    { t: 0, p: MOBILE_PARK },
    { t: 0.07, p: MOBILE_PARK },
    { t: 0.092, p: [100, 578, 10] },
    { t: 0.112, p: [150, 656, 58] },
    { t: 0.12, p: [154, 660, 60], ease: HOLD },
    { t: 0.128, p: [146, 654, 55] },
    { t: 0.136, p: [154, 659, 59] },
    { t: 0.144, p: [147, 655, 56] },
    { t: 0.16, p: [186, 664, 56] },
    { t: 0.178, p: [196, 674, 62], ease: SNAP },
    { t: 0.186, p: [199, 677, 63] },
    { t: 0.194, p: [193, 671, 59] },
    { t: 0.202, p: [200, 676, 62] },
    { t: 0.21, p: [194, 672, 60] },
    { t: 0.228, p: [176, 610, 40] },
    { t: 0.352, p: [160, 630, 48] },
    { t: 0.368, p: [166, 648, 54] },
    { t: 0.376, p: [168, 651, 56] },
    { t: 0.384, p: [162, 644, 51] },
    { t: 0.392, p: [168, 650, 55] },
    { t: 0.4, p: [163, 645, 52] },
    { t: 0.418, p: [170, 600, 34] },
    { t: 0.462, p: [180, 584, 30] },
    { t: 0.478, p: [182, 586, 32], ease: HOLD },
    { t: 0.486, p: [176, 580, 27] },
    { t: 0.494, p: [184, 585, 32] },
    { t: 0.502, p: [178, 581, 28] },
    { t: 0.51, p: [184, 585, 31] },
    { t: 0.53, p: [206, 575, 26] },
    { t: 0.55, p: [208, 574, 24], ease: HOLD },
    { t: 0.558, p: [202, 578, 20] },
    { t: 0.566, p: [209, 574, 25] },
    { t: 0.574, p: [203, 578, 21] },
    { t: 0.582, p: [208, 574, 24] },
    { t: 0.63, p: [218, 582, 28] },
    { t: 0.7, p: [228, 590, 32] },
    { t: 0.74, p: [222, 588, 28] },
    { t: 0.79, p: [230, 592, 33] },
    { t: 0.86, p: [190, 556, 14] },
    { t: 0.92, p: MOBILE_PARK },
    { t: 1, p: MOBILE_PARK },
  ],
};
export const MOBILE_ARM_TIMELINE = buildTimeline(0, 1, MOBILE_ARM.keys);

/* Tip positions are in the band's viewBox space (480 x 160). */
export const MOBILE_SPARKS = [
  { x: 79, y: 89, from: 0.112, to: 0.146, kind: "warm", size: 0.95 },
  { x: 102, y: 96, from: 0.178, to: 0.212, kind: "warm", size: 0.85 },
  { x: 87, y: 83, from: 0.368, to: 0.402, kind: "warm", size: 0.85 },
  { x: 95, y: 52, from: 0.462, to: 0.512, kind: "warm", size: 0.95 },
  { x: 108, y: 46, from: 0.548, to: 0.582, kind: "warm", size: 0.85 },
  { x: 118, y: 54, from: 0.65, to: 0.8, kind: "cool", size: 0.7 },
];

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

/** Polygon path for an n-tooth gear centred on (0, 0). */
export function gearPath(teeth, rOuter, rInner, holeRadius = 0) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step - Math.PI / 2;
    const tip = step * 0.2;
    const root = step * 0.5;
    pts.push([Math.cos(a - tip) * rInner, Math.sin(a - tip) * rInner]);
    pts.push([Math.cos(a) * rOuter, Math.sin(a) * rOuter]);
    pts.push([Math.cos(a + tip) * rOuter, Math.sin(a + tip) * rOuter]);
    pts.push([Math.cos(a + root - tip) * rInner, Math.sin(a + root - tip) * rInner]);
  }
  const d = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`).join(" ") + " Z";
  if (!holeRadius) return d;
  const h = `M ${holeRadius} 0 A ${holeRadius} ${holeRadius} 0 1 0 ${-holeRadius} 0 A ${holeRadius} ${holeRadius} 0 1 0 ${holeRadius} 0 Z`;
  return `${d} ${h}`;
}

/** Regular polygon points string centred on (cx, cy). */
export function polygonPoints(cx, cy, radius, sides, rotationDeg = -90) {
  const pts = [];
  for (let i = 0; i < sides; i += 1) {
    const a = ((rotationDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push(`${(cx + Math.cos(a) * radius).toFixed(2)},${(cy + Math.sin(a) * radius).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Ceiling truss lattice as one compound path. */
export function trussPath() {
  let d = "M 0 32 H 1600 M 0 58 H 1600";
  for (let x = -40; x < 1600; x += 72) {
    d += ` M ${x} 32 L ${x + 36} 58 L ${x + 72} 32`;
  }
  return d;
}

/** Opacity keyframes for a part that appears at [from, to] and stays. */
export function fadeInKeyframes([from, to]) {
  return {
    values: "0;0;1;1",
    keyTimes: `0;${from.toFixed(4)};${to.toFixed(4)};1`,
  };
}

/** Transform keyframes: settle from an offset into its rest position. */
export function settleKeyframes([from, to], dx, dy) {
  return {
    values: `${dx} ${dy};${dx} ${dy};0 0;0 0`,
    keyTimes: `0;${from.toFixed(4)};${to.toFixed(4)};1`,
    splines: `0 0 1 1;${SNAP};0 0 1 1`,
  };
}

/** Opacity keyframes for powered lights: brief flicker then steady glow. */
export function powerKeyframes([from, to]) {
  const span = to - from;
  const times = [
    0,
    from,
    from + span * 0.12,
    from + span * 0.26,
    from + span * 0.42,
    from + span * 0.58,
    from + span * 0.74,
    to,
    1,
  ];
  const values = [0, 0, 0.45, 0.1, 0.78, 0.42, 1, 1, 1];
  return {
    values: values.join(";"),
    keyTimes: times.map((t) => Math.min(t, 1).toFixed(4)).join(";"),
  };
}

/** SMIL rotate keyframes for a wheel rolling with the car's translation. */
export function wheelSpin(times, xs, sign = 1) {
  let acc = 0;
  const vals = [];
  const spl = [];
  for (let i = 0; i < times.length; i += 1) {
    if (i > 0) {
      const dx = xs[i] - xs[i - 1];
      if (dx !== 0) acc += (sign * (dx / 36) * R2D);
    }
    vals.push(`${acc.toFixed(1)} 0 0`);
  }
  for (let i = 0; i < times.length - 1; i += 1) {
    spl.push(xs[i + 1] !== xs[i] ? EASE : HOLD);
  }
  return {
    values: vals.join(";"),
    keyTimes: times.map((t) => t.toFixed(4)).join(";"),
    splines: spl.join(";"),
  };
}

/** 0→1→0 highlight for an event window inside the loop (steady at 0.22). */
export function windowPulse([from, to], low = 0.22, high = 1) {
  const a = from + 0.006;
  const b = to - 0.006;
  return {
    values: `${low};${low};${high};${high};${low};${low}`,
    keyTimes: `0;${from.toFixed(4)};${a.toFixed(4)};${b.toFixed(4)};${to.toFixed(4)};1`,
  };
}

/** Opacity keyframes for a short event between [from, to] inside the loop. */
export function burstKeyframes([from, to]) {
  const span = to - from;
  const times = [0, from, from + span * 0.12, from + span * 0.3, from + span * 0.48, from + span * 0.68, from + span * 0.86, to, 1];
  const values = [0, 0, 1, 0.35, 0.9, 0.25, 0.75, 0, 0];
  return {
    values: values.join(";"),
    keyTimes: times.map((t) => Math.min(t, 1).toFixed(4)).join(";"),
  };
}
