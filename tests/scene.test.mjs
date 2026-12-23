import test from 'node:test';
import assert from 'node:assert/strict';
import {pen,validateParts,applyEdit,explodedPosition,billOfMaterials,makePartFromPrompt} from '../src/scene.mjs';
test('manufacturing demo scene has nine valid parametric parts',()=>assert.equal(validateParts(pen).length,9));
test('reject duplicate IDs and invalid dimensions',()=>{assert.throws(()=>validateParts([...pen,pen[0]]));assert.throws(()=>validateParts([{...pen[0],size:[0,1,1]}]));});
test('edits preserve original for undo',()=>{const next=applyEdit(pen,{type:'move',id:'barrel',position:[1,2,3]});assert.deepEqual(next[0].position,[1,2,3]);assert.deepEqual(pen[0].position,[0,.02,0]);assert.throws(()=>applyEdit(pen,{type:'move',id:'missing',position:[0,0,0]}));});
test('explosion is a reversible view transform',()=>{assert.deepEqual(explodedPosition(pen[0],0,9,false),pen[0].position);assert.notDeepEqual(explodedPosition(pen[0],0,9,true),pen[0].position);});
test('BOM produces positive estimated mass and dimensions for each part',()=>{const rows=billOfMaterials(pen);assert.equal(rows.length,9);assert.ok(rows.every(r=>r.massG>0&&r.dimensionsMm.every(n=>n>0)));});
test('local prompt component library creates a unique spring',()=>{const first=makePartFromPrompt('add a compression spring',pen);assert.equal(first.shape,'helix');const second=makePartFromPrompt('add another spring',[...pen,first]);assert.notEqual(first.id,second.id);});
test('unsupported prompt does not pretend hosted AI exists',()=>assert.throws(()=>makePartFromPrompt('design a turbine blade',pen),/Hosted AI generation is not connected/));

test('spring BOM uses wire volume rather than its bounding cylinder',()=>{const spring=pen.find(p=>p.id==='spring');const estimate=billOfMaterials([spring])[0];const boundingCylinder=Math.PI*Math.pow(spring.size[0]/2,2)*spring.size[1]*Math.pow(50,3)/1000;assert.ok(estimate.volumeCm3<boundingCylinder*.25);});
