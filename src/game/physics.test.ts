import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIELD_ZONES,
  groundHeightAt,
  groundNormalAt,
  groundSlopeAlongHeading,
  getFieldAt,
} from './terrain';
import {
  FieldCoverageTracker,
  createInitialTractorState,
  getImplementWorldPosition,
  shiftGear,
  stepTractorPhysics,
  canAttachImplement,
} from './physics';

test('terrain heightfield is continuous and rises toward the hillside village', () => {
  const lowerY = groundHeightAt(0, 10);
  const upperY = groundHeightAt(0, -28);
  const villageY = groundHeightAt(0, -70);

  assert.ok(Number.isFinite(lowerY), 'lower field height must be finite');
  assert.ok(upperY > lowerY + 0.8, `upper terrace (${upperY}) should be above lower field (${lowerY})`);
  assert.ok(villageY > upperY + 5.0, `village hillside (${villageY}) should climb above upper terrace (${upperY})`);

  const n = groundNormalAt(0, 10);
  assert.ok(n.ny > 0.9, 'lower field normal should point nearly straight up');
});

test('getFieldAt accurately classifies lower and upper terraced fields', () => {
  assert.equal(getFieldAt(0, 10)?.id, 'field-lower');
  assert.equal(getFieldAt(0, -26)?.id, 'field-upper');
  assert.equal(getFieldAt(50, 10), null);
  assert.equal(getFieldAt(0, -70), null);
});

test('tractor accelerates forward, turns smoothly, and spins wheels in sync', () => {
  const state = createInitialTractorState();
  const startX = state.x;
  const startZ = state.z;
  const detached = { x: state.x, z: state.z };

  for (let i = 0; i < 60; i++) {
    stepTractorPhysics(state, { throttle: 1, brake: 0, steer: 0.4 }, 0.03, detached);
  }

  const dist = Math.hypot(state.x - startX, state.z - startZ);
  assert.ok(dist > 2.0, `tractor should move forward, moved ${dist}m`);
  assert.ok(state.speed > 1.5, 'tractor speed should increase');
  assert.ok(state.wheelSpinRear > 2.0, 'rear wheels should rotate proportionally');
  assert.ok(state.rpm > 1200, 'engine RPM should rise under throttle');
});

test('lowered seed drill adds drag, spins blades, and tracks field tilling progress', () => {
  const state = createInitialTractorState();
  state.implementAttached = true;
  state.implementLowered = true;
  state.gear = 1;
  const tracker = new FieldCoverageTracker(20, 20);
  const detached = { x: 0, z: 0 };

  let newlyTilled = 0;
  for (let i = 0; i < 45; i++) {
    const res = stepTractorPhysics(state, { throttle: 1, brake: 0, steer: 0 }, 0.03, detached);
    if (res.isTillingNow) {
      newlyTilled += tracker.markTilled(res.implementWorldPos.x, res.implementWorldPos.z, state.heading);
    }
  }

  assert.ok(state.implementLift < 0.28, 'implement should lower toward ground');
  assert.ok(state.bladeAngle > 2.0, 'rotavator blue blades should spin');
  assert.ok(newlyTilled > 0, 'tilling should mark field cells');
  assert.ok(tracker.getFieldCoverage(FIELD_ZONES[0].id) > 0, 'lower field coverage should increase');
});

test('shiftGear clamps cleanly between reverse (-1) and gear 4', () => {
  assert.equal(shiftGear(4, 1), 4);
  assert.equal(shiftGear(-1, -1), -1);
  assert.equal(shiftGear(0, 1), 1);
  assert.equal(shiftGear(0, -1), -1);
});

test('slope along heading matches uphill village direction', () => {
  // Heading = PI faces -Z (towards the hillside village)
  const uphill = groundSlopeAlongHeading(0, -52, Math.PI);
  const downhill = groundSlopeAlongHeading(0, -52, 0);
  assert.ok(uphill > 0.08, `facing village should be uphill (${uphill})`);
  assert.ok(downhill < -0.08, `facing away from village should be downhill (${downhill})`);
});

test('implement hitch attachment proximity works accurately', () => {
  const state = createInitialTractorState();
  const hitchPos = getImplementWorldPosition(state);
  state.implementAttached = false;
  assert.equal(canAttachImplement(state, { x: hitchPos.x, z: hitchPos.z }), true);
  assert.equal(canAttachImplement(state, { x: hitchPos.x + 12, z: hitchPos.z + 12 }), false);
});
