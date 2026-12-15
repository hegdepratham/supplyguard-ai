/* Data + geometry for the SupplyGuard AI login factory scene.
   Everything is expressed in SVG viewBox units so the scene can be rendered
   declaratively and animated with SMIL + CSS without any 3D dependency. */

export const LOOP_SECONDS = 36;
export const SPLINE = "0.42 0 0.58 1";

/* ----- Desktop scene (viewBox 0 0 1600 900) ----- */

export const DESKTOP_HUB = { x: 800, y: 448, labelX: 866 };

export const DESKTOP_TRUNK = "M 800 448 C 800 524 806 590 816 662";

export const DESKTOP_NODES = [
  {
    id: "raw",
    label: "Raw materials",
    tag: "STEEL · POLYMERS",
    x: 254,
    y: 506,
    place: "top",
    icon: "ingot",
    path: "M 254 506 C 430 528 600 500 794 452",
    dur: 6.2,
    begin: -0.4,
  },
  {
    id: "tyres",
    label: "Tyres & rubber",
    tag: "TREAD · COMPOUND",
    x: 232,
    y: 408,
    place: "left",
    icon: "tyre",
    path: "M 232 408 C 410 420 600 440 796 448",
    dur: 5.4,
    begin: -2.2,
  },
  {
    id: "engine",
    label: "Engine & mechanical",
    tag: "POWERTRAIN",
    x: 336,
    y: 348,
    place: "left",
    icon: "gear",
    path: "M 336 348 C 480 364 640 406 798 440",
    dur: 6.8,
    begin: -3.1,
  },
  {
    id: "logistics",
    label: "Logistics & transportation",
    tag: "INBOUND FREIGHT",
    x: 500,
    y: 310,
    place: "left",
    icon: "truck",
    path: "M 500 310 C 610 326 706 374 796 436",
    dur: 5.8,
    begin: -1.3,
  },
  {
    id: "electronics",
    label: "Electronics & semiconductors",
    tag: "ECUs · SENSORS",
    x: 652,
    y: 246,
    place: "top",
    icon: "chip",
    path: "M 652 246 C 710 270 746 340 786 424",
    dur: 5.0,
    begin: -0.8,
  },
  {
    id: "quality",
    label: "Quality inspection",
    tag: "PPAP · AUDIT",
    x: 776,
    y: 300,
    place: "top",
    icon: "shield",
    path: "M 776 300 C 792 328 800 366 800 418",
    dur: 4.4,
    begin: -2.6,
  },
];

/* Each arm: base x (bx). Shoulder sits at (bx, 588), tool tip at (bx + 172, 552).
   Station stops for the chassis are at x = 170, 420, 660. */
export const DESKTOP_ARMS = [
  {
    bx: 6,
    upper: [-4, 3, -4],
    fore: [6, -4, 6],
    tool: [-6, 5, -6],
    dur: [7.2, 5.8, 4.2],
    delay: [-0.5, -1.8, -0.9],
    spark: [0.152, 0.232],
  },
  {
    bx: 258,
    upper: [3, -4, 3],
    fore: [-5, 5, -5],
    tool: [5, -6, 5],
    dur: [8.1, 6.3, 4.8],
    delay: [-2.4, -0.4, -1.6],
    spark: [0.392, 0.472],
  },
  {
    bx: 498,
    upper: [-3, 4, -3],
    fore: [5, -5, 5],
    tool: [-5, 7, -5],
    dur: [6.4, 5.1, 4.5],
    delay: [-1.1, -2.9, -0.2],
    spark: [0.632, 0.712],
  },
];

/* Chassis loop along the belt (belt top surface sits at y = 690). */
export const CAR_TIMES = [0, 0.04, 0.18, 0.42, 0.66, 0.88, 1];
export const CAR_X = [-340, -150, 170, 420, 660, 960, 1560];
export const CAR_SPLINES = Array(CAR_TIMES.length - 1).fill(SPLINE).join(";");

/* Fade windows (fractions of the loop) for staged assembly. */
export const CAR_WINDOWS = {
  wheels: [0.17, 0.205],
  glass: [0.41, 0.445],
  lights: [0.65, 0.685],
};

export const DESKTOP_LAMPS = [180, 520, 860, 1200, 1510];

export const FLOOR_RAYS = [-420, -180, 0, 180, 360, 540, 720, 900, 1080, 1260, 1440, 1620, 1800, 2040];

/* ----- Mobile scenes: a compact hero strip (viewBox 0 0 480 210) and a
   conveyor band anchored under the form (viewBox 0 0 480 160) ----- */

export const MOBILE_HUB = { x: 240, y: 142 };

export const MOBILE_TRUNK = "M 240 142 C 240 168 244 194 248 216";

export const MOBILE_NODES = [
  {
    id: "m-raw",
    label: "Materials",
    x: 84,
    y: 112,
    icon: "ingot",
    path: "M 84 112 C 128 136 178 146 230 142",
    dur: 5.4,
    begin: -0.6,
  },
  {
    id: "m-elec",
    label: "Electronics",
    x: 176,
    y: 70,
    icon: "chip",
    path: "M 176 70 C 192 88 214 108 236 128",
    dur: 4.6,
    begin: -1.8,
  },
  {
    id: "m-quality",
    label: "Quality",
    x: 304,
    y: 70,
    icon: "shield",
    path: "M 304 70 C 288 88 266 108 244 128",
    dur: 4.9,
    begin: -3.2,
  },
  {
    id: "m-tyres",
    label: "Tyres",
    x: 396,
    y: 112,
    icon: "tyre",
    path: "M 396 112 C 352 136 302 146 250 142",
    dur: 5.8,
    begin: -3.0,
  },
];

export const MOBILE_BELT_Y = 104;
export const MOBILE_LOOP = 30;
export const MOBILE_CAR_TIMES = [0, 0.04, 0.18, 0.42, 0.66, 0.88, 1];
export const MOBILE_CAR_X = [-170, -130, 128, 208, 296, 404, 640];
export const MOBILE_CAR_SPLINES = Array(MOBILE_CAR_TIMES.length - 1).fill(SPLINE).join(";");

/* ----- Geometry helpers ----- */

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
  // Even-odd hole via a second sub-path.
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
  let d = "M 0 38 H 1600 M 0 66 H 1600";
  for (let x = -32; x < 1600; x += 64) {
    d += ` M ${x} 38 L ${x + 32} 66 L ${x + 64} 38`;
  }
  return d;
}

/** Opacity keyframes for the welding spark attached to a station's arm. */
export function sparkKeyframes([a, b]) {
  const times = [0, a, a + 0.012, a + 0.026, a + 0.038, a + 0.052, a + 0.068, b, 1];
  const values = [0, 0, 1, 0.2, 0.9, 0.15, 0.8, 0, 0];
  return {
    values: values.join(";"),
    keyTimes: times.map((t) => Math.min(t, 1).toFixed(3)).join(";"),
  };
}

/** Opacity keyframes for a staged car part across the 36 s loop. */
export function partKeyframes([from, to]) {
  return {
    values: "0;0;1;1;0;0",
    keyTimes: `0;${from};${to};0.945;0.965;1`,
  };
}
