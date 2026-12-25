import test from 'node:test';
import assert from 'node:assert/strict';
import {parts,joints} from '../src/armor.mjs';
import {validateParts} from '../src/scene.mjs';
test('armor parts pass scene validation and use known joints',()=>{
  validateParts(parts);
  const ids=new Set(joints.map(j=>j[0]));
  assert.ok(parts.every(p=>ids.has(p.joint)));
});
