import test from 'node:test';
import assert from 'node:assert/strict';
import {parts,joints} from '../src/armor.mjs';
import {validateParts} from '../src/scene.mjs';
test('armor parts pass scene validation and use known joints',()=>{
  validateParts(parts);
  const ids=new Set(joints.map(j=>j[0]));
  assert.ok(parts.every(p=>ids.has(p.joint)));
});
const base={id:'probe',shape:'box',size:[.2,.2,.2],position:[0,0,0],color:'#ffffff'};
test('validator accepts armor shapes and still rejects malformed parts',()=>{
  for (const shape of ['shell','ball','loft','fin','hinge','torus','gear'])
    assert.equal(validateParts([{...base,shape}]).length,1);
  assert.throws(()=>validateParts([{...base,shape:'cone'}]));
  assert.throws(()=>validateParts([{...base,shape:'loft',size:[0,.2,.2]}]));
});
