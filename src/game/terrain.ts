import type { FieldZone } from './types';

export const WORLD_HALF_SIZE = 120;
export const PLAYABLE_LIMIT = 68;

/**
 * Playable terraced Pakistani farmland zones modeled after Potohar/Punjab foothills.
 * Lower Main Field (Field 1) sits at y=0.0, Upper Terrace (Field 2) sits slightly elevated at y=1.35.
 */
export const FIELD_ZONES: FieldZone[] = [
  {
    id: 'field-lower',
    name: 'Lower Terrace · Wheat Plot',
    minX: -26,
    maxX: 24,
    minZ: -12,
    maxZ: 28,
    baseHeight: 0.0,
    targetCoverage: 85,
  },
  {
    id: 'field-upper',
    name: 'Upper Terrace · Millet Plot',
    minX: -28,
    maxX: 22,
    minZ: -38,
    maxZ: -16,
    baseHeight: 1.35,
    targetCoverage: 85,
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hashNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.085 + 0.7) * Math.cos(z * 0.092 - 0.4) * 0.45 +
    Math.sin(x * 0.21 - z * 0.17) * 0.2 +
    Math.cos(x * 0.04 + z * 0.035) * 0.5
  );
}

/**
 * Returns the continuous ground height at world (x, z).
 * Flat, playable terraced fields in the center/south, rising north/northeast into the Pakistani hillside village.
 */
export function groundHeightAt(x: number, z: number): number {
  // Base terrace transition from lower field (z > -12) to upper field (z < -16)
  const terrace1 = 1.35 * (1 - smoothstep(-16.2, -12.0, z));

  // Village hillside slope rising strongly behind the upper terrace (z < -40)
  const hillStartZ = -40;
  const hillFactor = smoothstep(hillStartZ, -95, z);
  const hillHeight =
    hillFactor * hillFactor * 20.0 +
    hillFactor * 6.0 * (0.5 + 0.5 * Math.sin(x * 0.045 + 0.8));

  // Stepped terrace shelves carved into the hillside for village houses
  let terraceHill = hillHeight;
  if (z < -40) {
    const stepSize = 3.2;
    const stepped = Math.floor(hillHeight / stepSize) * stepSize;
    const frac = (hillHeight - stepped) / stepSize;
    const blend = smoothstep(0.18, 0.82, frac);
    terraceHill = stepped + blend * stepSize * 0.85 + (frac * stepSize) * 0.15;
  }

  // Gentle side hills (west & east framing natural outdoor valley perimeter)
  const eastHill = smoothstep(32, 95, x) * (10.5 + 3.0 * Math.sin(z * 0.05));
  const westHill = smoothstep(-34, -95, x) * (8.5 + 2.5 * Math.cos(z * 0.045));
  const southRidge = smoothstep(38, 100, z) * (6.5 + 2.2 * Math.sin(x * 0.06));

  // Subtle natural micro-undulation outside active flat field interiors
  const inLower =
    x >= -26 && x <= 24 && z >= -12 && z <= 28;
  const inUpper =
    x >= -28 && x <= 22 && z >= -38 && z <= -16;
  const flatMask = inLower || inUpper ? 0.04 : 1.0;
  const undulation = hashNoise(x, z) * 0.35 * flatMask;

  // Ramp connecting lower & upper fields smoothly on the east side (x in 16..24)
  const rampX = smoothstep(14, 18, x) * (1 - smoothstep(23, 27, x));
  const rampZ = (1 - smoothstep(-18, -11, z));
  const rampHeight = rampX > 0 && z > -18 && z < -11 ? rampZ * 1.35 * rampX : 0;

  let h = terrace1 + terraceHill + eastHill + westHill + southRidge + undulation;
  if (rampX > 0.01 && z > -18 && z < -11) {
    const smoothRamp = 1.35 * (1 - smoothstep(-16.5, -11.5, z));
    h = h * (1 - rampX) + (smoothRamp + 0.04 * hashNoise(x, z)) * rampX + rampHeight * 0;
  }

  // Keep farm lane on the east side (x ~ 25..31) gently graded
  const laneMask = smoothstep(22, 26, x) * (1 - smoothstep(30, 34, x)) * (1 - smoothstep(-38, -46, z));
  if (laneMask > 0.01 && z > -42 && z < 34) {
    const laneTarget = 1.35 * (1 - smoothstep(-22, -6, z));
    h = h * (1 - laneMask * 0.75) + laneTarget * (laneMask * 0.75);
  }

  return h;
}

/**
 * Returns the unit surface normal at world (x, z) using central finite differences.
 */
export function groundNormalAt(
  x: number,
  z: number,
): { nx: number; ny: number; nz: number } {
  const eps = 0.35;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);

  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { nx: nx / len, ny: ny / len, nz: nz / len };
}

/**
 * Returns the slope pitch angle (radians) along a given heading vector.
 * Positive means climbing uphill.
 */
export function groundSlopeAlongHeading(
  x: number,
  z: number,
  heading: number,
): number {
  const step = 1.0;
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const hFront = groundHeightAt(x + sinH * step, z + cosH * step);
  const hBack = groundHeightAt(x - sinH * step, z - cosH * step);
  return Math.atan2(hFront - hBack, 2 * step);
}

/**
 * Returns the slope roll angle (radians) perpendicular to heading.
 */
export function groundRollAcrossHeading(
  x: number,
  z: number,
  heading: number,
): number {
  const step = 0.9;
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);
  const hRight = groundHeightAt(x + rightX * step, z + rightZ * step);
  const hLeft = groundHeightAt(x - rightX * step, z - rightZ * step);
  return Math.atan2(hLeft - hRight, 2 * step);
}

/**
 * Determines which field zone contains world (x, z), if any.
 */
export function getFieldAt(x: number, z: number): FieldZone | null {
  for (let i = 0; i < FIELD_ZONES.length; i++) {
    const f = FIELD_ZONES[i];
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      return f;
    }
  }
  return null;
}

/**
 * Returns true if (x, z) is on the dirt access lane between the fields and village.
 */
export function isOnDirtRoad(x: number, z: number): number {
  // East access track running north-south
  const distEastLane = Math.abs(x - (27.5 + Math.sin(z * 0.06) * 1.2));
  const eastRoad =
    z >= -44 && z <= 36 ? 1 - smoothstep(2.0, 4.0, distEastLane) : 0;

  // South approach lane curving past Field 1
  const distSouthLane = Math.abs(z - (31.5 + Math.cos(x * 0.05) * 1.4));
  const southRoad =
    x >= -34 && x <= 32 ? 1 - smoothstep(2.1, 4.2, distSouthLane) : 0;

  return Math.max(eastRoad, southRoad);
}

/**
 * World-to-field splat texture UV helper (maps playable [-64, 64] area into [0, 1]).
 */
export const TILL_MAP_HALF_SPAN = 56;
export function worldToTillUv(x: number, z: number): { u: number; v: number } {
  return {
    u: (x + TILL_MAP_HALF_SPAN) / (TILL_MAP_HALF_SPAN * 2),
    v: (z + TILL_MAP_HALF_SPAN) / (TILL_MAP_HALF_SPAN * 2),
  };
}
