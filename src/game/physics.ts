import {
  FIELD_ZONES,
  PLAYABLE_LIMIT,
  groundHeightAt,
  groundRollAcrossHeading,
  groundSlopeAlongHeading,
  getFieldAt,
} from './terrain';
import type { ControlInput, FieldZone, Gear, TractorState } from './types';

export const IMPLEMENT_HITCH_OFFSET = -2.76; // rear distance behind bigger NH 850 tractor origin
export const IMPLEMENT_WORK_WIDTH = 2.85; // Al-Qasim 11-tyne seed drill width (meters)
export const MAX_STEER_ANGLE = 0.52; // ~30 deg
export const WHEELBASE = 2.54; // heavy NH 850 wheelbase

const GEAR_TOP_SPEED: Record<Gear, number> = {
  [-1]: 4.8,
  [0]: 0,
  [1]: 3.8, // heavy tilling gear
  [2]: 6.2, // optimal seed drill gear
  [3]: 9.5, // field transport
  [4]: 14.2, // road speed
};

const GEAR_TORQUE: Record<Gear, number> = {
  [-1]: 7.2,
  [0]: 0,
  [1]: 10.5,
  [2]: 8.6,
  [3]: 6.2,
  [4]: 4.6,
};

export const IDLE_RPM = 700;
export const MAX_RPM = 2400;

export function createInitialTractorState(): TractorState {
  const x = -2.5;
  const z = 11.5;
  const y = groundHeightAt(x, z);
  return {
    x,
    y,
    z,
    heading: Math.PI * 0.96, // facing north-west towards upper terraced village vista
    speed: 0,
    steerAngle: 0,
    gear: 2,
    rpm: IDLE_RPM,
    wheelSpinRear: 0,
    wheelSpinFront: 0,
    pitch: 0,
    roll: 0,
    pitchVel: 0,
    rollVel: 0,
    engineLoad: 0.15,
    implementAttached: true,
    implementLowered: false,
    implementLift: 1.0,
    ptoAngle: 0,
    bladeAngle: 0,
    headlightsOn: true,
    fuel: 96,
    distanceTraveled: 0,
    tillingActive: false,
  };
}

export function getImplementWorldPosition(tractor: TractorState): {
  x: number;
  z: number;
  y: number;
} {
  const ix = tractor.x + Math.sin(tractor.heading) * IMPLEMENT_HITCH_OFFSET;
  const iz = tractor.z + Math.cos(tractor.heading) * IMPLEMENT_HITCH_OFFSET;
  const iy = groundHeightAt(ix, iz);
  return { x: ix, y: iy, z: iz };
}

export function shiftGear(current: Gear, delta: 1 | -1): Gear {
  const next = current + delta;
  if (next < -1) return -1;
  if (next > 4) return 4;
  return next as Gear;
}

export interface PhysicsStepResult {
  implementWorldPos: { x: number; y: number; z: number };
  impactBump: number;
  isTillingNow: boolean;
}

/**
 * Pure deterministic fixed-step physics update for the Al-Ghazi New Holland tractor.
 */
export function stepTractorPhysics(
  state: TractorState,
  input: ControlInput,
  rawDt: number,
  implementPosWhenDetached: { x: number; z: number },
): PhysicsStepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const clampedThrottle = Math.max(0, Math.min(1, input.throttle));
  const clampedBrake = Math.max(0, Math.min(1, input.brake));
  const clampedSteer = Math.max(-1, Math.min(1, input.steer));

  // Smooth front wheel steering response
  const targetSteer = -clampedSteer * MAX_STEER_ANGLE;
  const steerRate = 4.2;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, steerRate * dt);

  // Hydraulic implement lift interpolation (smooth realistic hydraulic piston speed)
  const targetLift = state.implementAttached && state.implementLowered ? 0.0 : 1.0;
  const liftSpeed = 1.9;
  if (state.implementLift < targetLift) {
    state.implementLift = Math.min(targetLift, state.implementLift + liftSpeed * dt);
  } else if (state.implementLift > targetLift) {
    state.implementLift = Math.max(targetLift, state.implementLift - liftSpeed * dt);
  }

  // Terrain slope under tractor
  const slopeAngle = groundSlopeAlongHeading(state.x, state.z, state.heading);
  const rollTerrain = groundRollAcrossHeading(state.x, state.z, state.heading);

  // Determine gear direction and top speed
  const gearSign = state.gear < 0 ? -1 : state.gear > 0 ? 1 : 0;
  const topSpeed = GEAR_TOP_SPEED[state.gear];
  const baseTorque = GEAR_TORQUE[state.gear];

  // Auto-reverse convenience if brake is held while nearly stopped in forward gear
  const effectiveGearDir =
    clampedBrake > 0.25 && state.speed <= 0.4 && clampedThrottle < 0.1
      ? -1
      : gearSign;

  // Compute implement tilling resistance when lowered into soil
  const drillTouchingSoil = state.implementAttached && state.implementLift < 0.28;
  const soilDrag = drillTouchingSoil ? 3.15 : 0;

  let accel = 0;
  if (clampedThrottle > 0.02 && gearSign !== 0) {
    const speedRatio = Math.abs(state.speed) / Math.max(1, topSpeed);
    const torqueCurve = Math.max(0.18, 1.0 - speedRatio * 0.72);
    // Tractor pulls strongly in lower gears even while tilling
    const effTorque = baseTorque * torqueCurve * (drillTouchingSoil ? 0.88 : 1.0);
    accel += gearSign * effTorque * clampedThrottle;
    // Soft governor limiting at gear top speed
    if (Math.sign(state.speed) === gearSign && Math.abs(state.speed) > topSpeed) {
      accel *= 0.1;
    }
  }

  if (clampedBrake > 0.02) {
    if (effectiveGearDir === -1 && state.speed <= 0.35 && clampedThrottle < 0.1) {
      // Reverse smoothly when brake held at standstill
      const revTop = GEAR_TOP_SPEED[-1];
      if (Math.abs(state.speed) < revTop) {
        accel -= 5.8 * clampedBrake;
      }
    } else if (Math.abs(state.speed) > 0.05) {
      accel -= Math.sign(state.speed) * 9.8 * clampedBrake;
    } else {
      state.speed = 0;
    }
  }

  // Gravity slope pull + rolling resistance + soil drag
  const gravityPull = -Math.sin(slopeAngle) * 7.8;
  const rollingDrag = state.speed * (0.95 + soilDrag * 0.55);
  const staticFriction =
    clampedThrottle < 0.05 && clampedBrake < 0.05 && Math.abs(state.speed) < 0.15
      ? -state.speed * 10
      : 0;

  const prevSpeed = state.speed;
  state.speed += (accel + gravityPull - rollingDrag + staticFriction) * dt;

  // Hard cap overall speeds
  const maxAllowed = Math.max(topSpeed, GEAR_TOP_SPEED[-1]) * 1.12;
  if (state.speed > maxAllowed) state.speed = maxAllowed;
  if (state.speed < -GEAR_TOP_SPEED[-1] * 1.05) state.speed = -GEAR_TOP_SPEED[-1] * 1.05;
  if (Math.abs(state.speed) < 0.025 && clampedThrottle < 0.05 && Math.abs(gravityPull) < 0.6) {
    state.speed = 0;
  }

  // Bicycle/Ackermann heading integration
  const turnRadiusFactor = Math.tan(state.steerAngle) / WHEELBASE;
  const dHeading = state.speed * turnRadiusFactor * dt;
  state.heading += dHeading;

  // Integrate world position with natural valley boundary containment
  const nextX = state.x + Math.sin(state.heading) * state.speed * dt;
  const nextZ = state.z + Math.cos(state.heading) * state.speed * dt;

  let hitBoundary = 0;
  if (Math.abs(nextX) > PLAYABLE_LIMIT || nextZ > 36 || nextZ < -41) {
    const clampedX = Math.max(-PLAYABLE_LIMIT, Math.min(PLAYABLE_LIMIT, nextX));
    const clampedZ = Math.max(-41, Math.min(36, nextZ));
    if (clampedX !== nextX || clampedZ !== nextZ) {
      hitBoundary = Math.min(1, Math.abs(state.speed) / 6);
      state.speed *= 0.2;
    }
    state.x = clampedX;
    state.z = clampedZ;
  } else {
    state.x = nextX;
    state.z = nextZ;
  }

  // Avoid driving inside lower-to-upper steep vertical mud wall unless on east ramp
  const newY = groundHeightAt(state.x, state.z);
  const bumpDelta = Math.abs(newY - state.y);
  state.y = newY;

  // Wheel rotation synced to distance traveled (zero skating!)
  const distStep = state.speed * dt;
  state.distanceTraveled += Math.abs(distStep);
  state.wheelSpinRear += distStep / 0.92; // big NH 850 rear tire radius (0.78 * 1.18)
  state.wheelSpinFront += distStep / 0.54; // wide NH 850 front tire radius (0.46 * 1.18)

  // Engine RPM & load dynamics
  const speedRatio =
    topSpeed > 0 ? Math.min(1, Math.abs(state.speed) / topSpeed) : 0;
  const targetRpm =
    IDLE_RPM +
    Math.max(clampedThrottle * 0.65, speedRatio * 0.85) * (MAX_RPM - IDLE_RPM) *
      (drillTouchingSoil && Math.abs(state.speed) > 0.3 ? 1.08 : 1.0);
  state.rpm += (Math.min(MAX_RPM, targetRpm) - state.rpm) * Math.min(1, 5.2 * dt);
  state.engineLoad = Math.max(
    0.1,
    Math.min(1, clampedThrottle * 0.6 + (drillTouchingSoil ? 0.38 : 0) + Math.abs(slopeAngle) * 1.4),
  );

  // Fuel consumption (gentle realistic pace)
  if (state.fuel > 0) {
    state.fuel = Math.max(0, state.fuel - (0.04 + state.engineLoad * 0.14) * dt);
  }

  // PTO & rotavator blue J-blade spinning
  const isTillingNow =
    drillTouchingSoil && Math.abs(state.speed) > 0.25 && state.implementAttached;
  state.tillingActive = isTillingNow;
  if (state.implementAttached) {
    const ptoSpeed = drillTouchingSoil ? 9.5 + Math.abs(state.speed) * 1.5 : 1.8;
    state.ptoAngle += ptoSpeed * dt;
    if (isTillingNow || (state.implementLowered && state.engineLoad > 0.2)) {
      state.bladeAngle += (10.0 + Math.abs(state.speed) * 2.2) * dt;
    }
  }

  // Chassis spring-damper pitch & roll suspension (responds to slope, acceleration, steering, engine vibration)
  const longAccel = (state.speed - prevSpeed) / Math.max(dt, 0.001);
  const lateralForce = state.speed * (state.speed * turnRadiusFactor);
  const targetPitch = -slopeAngle + Math.max(-0.08, Math.min(0.08, -longAccel * 0.008));
  const targetRoll = rollTerrain + Math.max(-0.07, Math.min(0.07, lateralForce * 0.015));

  const springK = 36;
  const damperC = 9.5;
  state.pitchVel += ((targetPitch - state.pitch) * springK - state.pitchVel * damperC) * dt;
  state.rollVel += ((targetRoll - state.roll) * springK - state.rollVel * damperC) * dt;
  state.pitch += state.pitchVel * dt;
  state.roll += state.rollVel * dt;

  const impPos = state.implementAttached
    ? getImplementWorldPosition(state)
    : {
        x: implementPosWhenDetached.x,
        z: implementPosWhenDetached.z,
        y: groundHeightAt(implementPosWhenDetached.x, implementPosWhenDetached.z),
      };

  const activeField = getFieldAt(impPos.x, impPos.z);

  return {
    implementWorldPos: impPos,
    impactBump: Math.max(hitBoundary, Math.min(1, bumpDelta * 2.5)),
    isTillingNow: isTillingNow && activeField !== null,
  };
}

/**
 * Pure coverage grid tracker for measuring % tilled in each terraced Pakistani field.
 */
export class FieldCoverageTracker {
  public readonly cols: number;
  public readonly rows: number;
  private grids: Map<string, Uint8Array> = new Map();
  private counts: Map<string, number> = new Map();

  constructor(cols = 28, rows = 24) {
    this.cols = cols;
    this.rows = rows;
    this.reset();
  }

  public reset(): void {
    this.grids.clear();
    this.counts.clear();
    for (const field of FIELD_ZONES) {
      this.grids.set(field.id, new Uint8Array(this.cols * this.rows));
      this.counts.set(field.id, 0);
    }
  }

  /**
   * Marks the area covered by the implement blade bar as tilled and returns newly tilled cells.
   */
  public markTilled(
    wx: number,
    wz: number,
    heading: number,
    width = IMPLEMENT_WORK_WIDTH,
  ): number {
    let newlyTilled = 0;
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    const samples = 5;

    for (let s = 0; s < samples; s++) {
      const t = (s / (samples - 1)) - 0.5;
      const px = wx + rightX * width * t;
      const pz = wz + rightZ * width * t;
      const field = getFieldAt(px, pz);
      if (!field) continue;

      const grid = this.grids.get(field.id);
      if (!grid) continue;

      const u = (px - field.minX) / (field.maxX - field.minX);
      const v = (pz - field.minZ) / (field.maxZ - field.minZ);
      const c = Math.max(0, Math.min(this.cols - 1, Math.floor(u * this.cols)));
      const r = Math.max(0, Math.min(this.rows - 1, Math.floor(v * this.rows)));
      const idx = r * this.cols + c;
      if (grid[idx] === 0) {
        grid[idx] = 1;
        this.counts.set(field.id, (this.counts.get(field.id) ?? 0) + 1);
        newlyTilled++;
      }
    }

    return newlyTilled;
  }

  public getFieldCoverage(fieldId: string): number {
    const count = this.counts.get(fieldId) ?? 0;
    return Math.min(100, (count / (this.cols * this.rows)) * 100);
  }

  public getFieldSummary(fieldId: string): {
    percent: number;
    complete: boolean;
    zone: FieldZone | undefined;
  } {
    const zone = FIELD_ZONES.find((f) => f.id === fieldId);
    const pct = this.getFieldCoverage(fieldId);
    return {
      percent: pct,
      complete: zone ? pct >= zone.targetCoverage : false,
      zone,
    };
  }

  public getTotalCoverage(): number {
    let total = 0;
    for (const f of FIELD_ZONES) {
      total += this.getFieldCoverage(f.id);
    }
    return total / FIELD_ZONES.length;
  }

  public getCompletedCount(): number {
    let done = 0;
    for (const f of FIELD_ZONES) {
      if (this.getFieldCoverage(f.id) >= f.targetCoverage) done++;
    }
    return done;
  }
}

export function canAttachImplement(
  tractor: TractorState,
  detachedPos: { x: number; z: number },
): boolean {
  if (tractor.implementAttached) return true;
  const hitch = getImplementWorldPosition(tractor);
  return Math.hypot(hitch.x - detachedPos.x, hitch.z - detachedPos.z) < 4.0;
}
