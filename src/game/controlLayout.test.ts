import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONTROL_LAYOUT,
  clampControlPos,
  flipControlSide,
  getHorizontalSide,
  mirrorControlLayout,
  parseControlLayout,
  swapMoveAndAimPads,
} from './controlLayout.ts';

test('flipControlSide moves jetpack button between right and left without overlapping dash', () => {
  assert.equal(getHorizontalSide(DEFAULT_CONTROL_LAYOUT.jetBtn), 'right');
  const flipped = flipControlSide(DEFAULT_CONTROL_LAYOUT, 'jetBtn');
  assert.equal(getHorizontalSide(flipped.jetBtn), 'left');
  assert.equal(flipped.jetBtn.yPct, DEFAULT_CONTROL_LAYOUT.jetBtn.yPct);
  // Dash swaps cleanly to right so the two buttons never stack on top of each other
  assert.equal(getHorizontalSide(flipped.dashBtn), 'right');
  assert.deepEqual(flipped.movePad, DEFAULT_CONTROL_LAYOUT.movePad);

  const back = flipControlSide(flipped, 'jetBtn');
  assert.equal(getHorizontalSide(back.jetBtn), 'right');
  assert.equal(getHorizontalSide(back.dashBtn), 'left');
  assert.equal(back.jetBtn.xPct, DEFAULT_CONTROL_LAYOUT.jetBtn.xPct);
});

test('swapMoveAndAimPads exchanges pad locations and mirrorControlLayout flips all', () => {
  const swapped = swapMoveAndAimPads(DEFAULT_CONTROL_LAYOUT);
  assert.deepEqual(swapped.movePad, DEFAULT_CONTROL_LAYOUT.aimPad);
  assert.deepEqual(swapped.aimPad, DEFAULT_CONTROL_LAYOUT.movePad);

  const mirrored = mirrorControlLayout(DEFAULT_CONTROL_LAYOUT);
  assert.equal(getHorizontalSide(mirrored.movePad), 'left');
  assert.equal(getHorizontalSide(mirrored.aimPad), 'right');
  assert.equal(getHorizontalSide(mirrored.jetBtn), 'left');
});

test('clampControlPos and parseControlLayout guard bounds and corrupt storage', () => {
  const clamped = clampControlPos({ xPct: -20, yPct: 140 }, 'jetBtn');
  assert.ok(clamped.xPct >= 8 && clamped.xPct <= 92);
  assert.ok(clamped.yPct >= 16 && clamped.yPct <= 92);

  const fallback = parseControlLayout('{bad json');
  assert.deepEqual(fallback, DEFAULT_CONTROL_LAYOUT);

  const custom = flipControlSide(DEFAULT_CONTROL_LAYOUT, 'jetBtn');
  const restored = parseControlLayout(JSON.stringify(custom));
  assert.deepEqual(restored, custom);
  assert.ok(restored.zoomBtn, 'zoomBtn must always exist in parsed layouts');
  assert.equal(getHorizontalSide(restored.zoomBtn), 'left');
  assert.equal(getHorizontalSide(mirrorControlLayout(DEFAULT_CONTROL_LAYOUT).zoomBtn), 'right');
});
