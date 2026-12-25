import test from 'node:test';
import assert from 'node:assert/strict';
import { createAsyncSessionGate } from '../src/asyncSession.mjs';

test('a new async session supersedes the previous generation', () => {
  const gate = createAsyncSessionGate();
  const first = gate.begin();
  const second = gate.begin();
  assert.equal(gate.isCurrent(first), false);
  assert.equal(gate.isCurrent(second), true);
});

test('invalidation cancels pending asynchronous work', () => {
  const gate = createAsyncSessionGate();
  const token = gate.begin();
  gate.invalidate();
  assert.equal(gate.isCurrent(token), false);
});

test('a restarted session cannot be invalidated by an old token', () => {
  const gate = createAsyncSessionGate();
  const oldToken = gate.begin();
  gate.invalidate();
  const currentToken = gate.begin();
  assert.equal(gate.isCurrent(oldToken), false);
  assert.equal(gate.isCurrent(currentToken), true);
});

test('invalid tokens are never current', () => {
  const gate = createAsyncSessionGate();
  gate.begin();
  assert.equal(gate.isCurrent(null), false);
  assert.equal(gate.isCurrent('1'), false);
  assert.equal(gate.isCurrent(0), false);
});
