import test from 'node:test';
import assert from 'node:assert/strict';
import { getMap } from './maps.ts';
import {
  BASE_SIGHT_RADIUS,
  computeVisibility,
  hasLineOfSight,
  raycastSolidDistance,
} from './visibility.ts';
import type { MapDef } from './types.ts';

const TEST_MAP: MapDef = {
  ...getMap('canyon_outpost'),
  width: 90,
  floorY: 0,
  ceilingY: 40,
  platforms: [
    { id: 'wall', x: 0, y: 4, w: 2, h: 8, depth: 5, material: 'concrete' },
    { id: 'catwalk', x: 18, y: 4, w: 10, h: 0.7, depth: 4, material: 'steel' },
  ],
};

test('solid bunker wall blocks line of sight and hides enemies completely', () => {
  assert.equal(hasLineOfSight(-10, 3, 10, 3, TEST_MAP), false);
  const res = computeVisibility(
    { id: 'me', x: -10, y: 2, aimAngle: 0 },
    { id: 'enemy', x: 10, y: 2, alive: true, aiLastFireTime: 0, fireCooldown: 0 },
    TEST_MAP,
    1,
    -10,
    5
  );
  assert.equal(res.visible, false);
  assert.equal(res.reason, 'wall');
});

test('thin steel catwalk allows visibility and clear LOS reveals nearby enemies', () => {
  assert.equal(hasLineOfSight(12, 3, 24, 5, TEST_MAP), true);
  const res = computeVisibility(
    { id: 'me', x: 12, y: 2, aimAngle: 0 },
    { id: 'enemy', x: 24, y: 2, alive: true, aiLastFireTime: 0, fireCooldown: 0 },
    TEST_MAP,
    1,
    -10,
    5
  );
  assert.equal(res.visible, true);
  assert.equal(res.reason, 'clear');
  assert.ok(res.alpha > 0.8);
});

test('scoping with 50x sniper dramatically extends visibility down the aim line', () => {
  const farX = BASE_SIGHT_RADIUS + 42;
  const unzoomed = computeVisibility(
    { id: 'me', x: 10, y: 2, aimAngle: 0 },
    { id: 'far', x: 10 + farX, y: 2, alive: true, aiLastFireTime: 0, fireCooldown: 0 },
    TEST_MAP,
    1,
    -10,
    5
  );
  assert.equal(unzoomed.visible, false);
  assert.equal(unzoomed.reason, 'far');

  const scoped = computeVisibility(
    { id: 'me', x: 10, y: 2, aimAngle: 0 },
    { id: 'far', x: 10 + farX, y: 2, alive: true, aiLastFireTime: 0, fireCooldown: 0 },
    TEST_MAP,
    50,
    -10,
    5
  );
  assert.equal(scoped.visible, true);
  assert.equal(scoped.reason, 'clear');
});

test('firing behind a wall triggers radar muzzle blip without exposing body through wall', () => {
  const res = computeVisibility(
    { id: 'me', x: -10, y: 2, aimAngle: 0 },
    { id: 'enemy', x: 10, y: 2, alive: true, aiLastFireTime: 0, fireCooldown: 0 },
    TEST_MAP,
    1,
    4.8,
    5.0
  );
  assert.equal(res.visible, false);
  assert.equal(res.reason, 'muzzle');
});

test('rangefinder raycast accurately stops at solid walls and measures distance', () => {
  const hit = raycastSolidDistance(-10, 3, 0, 80, TEST_MAP);
  assert.equal(hit.hitSolid, true);
  assert.ok(hit.dist >= 8.5 && hit.dist <= 10.5, `expected ~9m hit, got ${hit.dist}`);
});
