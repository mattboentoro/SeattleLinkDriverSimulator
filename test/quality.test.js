import test from 'node:test';
import assert from 'node:assert/strict';
import { Governor } from '../src/quality.js';

const run = (governor, seconds, dt) => {
  const steps = [];
  for (let t = 0; t < seconds; t += dt) {
    const step = governor.sample(dt);
    if (step) steps.push(step);
  }
  return steps;
};

test('a smooth 60 fps run keeps full quality', () => {
  const governor = new Governor(true);
  assert.deepEqual(run(governor, 30, 1/60), []);
  assert.equal(governor.scale, 1);
});

test('sustained slow frames drop the extras before resolution, then stop at the floor', () => {
  const governor = new Governor(true);
  assert.deepEqual(run(governor, 3.5, 1/30), []);
  assert.deepEqual(run(governor, 60, 1/30), ['extras', 'scale', 'scale', 'scale']);
  assert.equal(governor.scale, .6);
});

test('a phone without extras goes straight to resolution', () => {
  const governor = new Governor(false);
  assert.deepEqual(run(governor, 7, 1/25)[0], 'scale');
});

test('pauses and brief hitches do not lower quality', () => {
  const governor = new Governor(true);
  for (let i = 0; i < 40; i++) {
    run(governor, 3, 1/60);
    assert.equal(governor.sample(2.5), undefined);
    assert.equal(governor.sample(.2), undefined);
  }
  assert.equal(governor.extras, true);
});

test('a new run restores resolution but not the extras', () => {
  const governor = new Governor(true);
  run(governor, 20, 1/20);
  governor.reset();
  assert.equal(governor.scale, 1);
  assert.equal(governor.extras, false);
});
