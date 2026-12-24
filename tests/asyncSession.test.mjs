import test from 'node:test';
import assert from 'node:assert/strict';
import { createAsyncSessionGate } from '../src/asyncSession.mjs';

test('a newly begun session supersedes the previous session', () => {
  const gate = createAsyncSessionGate();
  const first = gate.begin();
  const second = gate.begin();
  assert.equal(gate.isCurrent(first), false);
  assert.equal(gate.isCurrent(second), true);
});

test('invalidate cancels a pending session', () => {
  const gate = createAsyncSessionGate();
  const token = gate.begin();
  gate.invalidate();
  assert.equal(gate.isCurrent(token), false);
});

test('unknown, malformed and non-integer tokens are never current', () => {
  const gate = createAsyncSessionGate();
  gate.begin();
  assert.equal(gate.isCurrent(0), false);
  assert.equal(gate.isCurrent('1'), false);
  assert.equal(gate.isCurrent(1.5), false);
});
