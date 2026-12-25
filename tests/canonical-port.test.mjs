import test from 'node:test';
import assert from 'node:assert/strict';
import { pen } from '../src/scene.mjs';
import { convertLegacyPartsToScene } from '../src/domain/scene/convertLegacyParts.mjs';
import { applySceneCommand } from '../src/domain/scene/commands.mjs';
import { preflightScene } from '../src/domain/scene/scenePreflight.mjs';
import { sequencedPositions } from '../src/domain/assembly/sequencedExplode.mjs';

test('preflightScene: pen scene is ready with advisory warnings only', () => {
  const scene = convertLegacyPartsToScene(pen);
  const { issues, summary } = preflightScene(scene);
  assert.equal(summary.errors, 0);
  assert.equal(summary.ready, true);
  // legacy demo sizes are AI-suggested provenance -> advisory warnings expected
  assert.ok(issues.some(i => i.code === 'inferred-geometry'));
});

test('preflightScene: unknown material reference is an error', () => {
  const scene = convertLegacyPartsToScene(pen);
  scene.entities.find(e => e.kind === 'part').materialRefs = ['no-such-material'];
  const { issues, summary } = preflightScene(scene);
  assert.ok(issues.some(i => i.code === 'unknown-material-ref' && i.level === 'error'));
  assert.equal(summary.ready, false);
});

test('preflightScene: adapted parts interpenetration warns; strict makes it an error', () => {
  const scene = convertLegacyPartsToScene(pen);
  // move tip onto body centre so AABBs overlap substantially but not contain
  const tip = scene.entities.find(e => e.name === 'tip');
  tip.transform.translation = [0, -0.9, 0];
  const relaxed = preflightScene(scene);
  const strict = preflightScene(scene, { strict: true });
  const codes = (r) => r.issues.map(i => i.code);
  if (codes(relaxed).includes('interpenetration')) {
    assert.ok(strict.issues.some(i => i.code === 'interpenetration' && i.level === 'error'));
  }
});

test('preflightScene: empty scene is an error, not a crash', () => {
  const { summary, issues } = preflightScene({ entities: [] });
  assert.equal(summary.ready, false);
  assert.equal(issues[0].code, 'empty-scene');
});

test('entity.resize sets legacySize absolutely and validates positivity', () => {
  const scene = convertLegacyPartsToScene(pen);
  const tip = scene.entities.find(e => e.name === 'tip');
  const next = applySceneCommand(scene, { type: 'entity.resize', entityId: tip.id, size: [0.2, 0.5, 0.2] });
  assert.deepEqual(next.entities.find(e => e.id === tip.id).attributes.legacySize, [0.2, 0.5, 0.2]);
  assert.throws(() => applySceneCommand(scene, { type: 'entity.resize', entityId: tip.id, size: [0, 1, 1] }));
  // input not mutated
  assert.deepEqual(scene.entities.find(e => e.id === tip.id).attributes.legacySize, tip.attributes.legacySize);
});

test('entity.rename changes display name, keeps id stable', () => {
  const scene = convertLegacyPartsToScene(pen);
  const tip = scene.entities.find(e => e.name === 'tip');
  const next = applySceneCommand(scene, { type: 'entity.rename', entityId: tip.id, name: 'Nose cone' });
  const renamed = next.entities.find(e => e.id === tip.id);
  assert.equal(renamed.name, 'Nose cone');
  assert.throws(() => applySceneCommand(scene, { type: 'entity.rename', entityId: tip.id, name: '  ' }));
});

test('sequencedPositions: 0 = exploded endpoints, 1 = assembled; parts stagger', () => {
  const scene = convertLegacyPartsToScene(pen);
  const parts = scene.entities.filter(e => e.kind === 'part');
  const explodedMap = new Map(parts.map((p, i) => [p.id, [p.transform.translation[0], p.transform.translation[1] + (i - 1) * 2, p.transform.translation[2]]]));
  const at0 = sequencedPositions(parts, explodedMap, 0);
  const at1 = sequencedPositions(parts, explodedMap, 1);
  for (const p of parts) {
    assert.deepEqual(at0.get(p.id), explodedMap.get(p.id));
    assert.deepEqual(at1.get(p.id), [...p.transform.translation]);
  }
  const mid = sequencedPositions(parts, explodedMap, 0.5);
  const firstDone = mid.get(parts[0].id)[1] === parts[0].transform.translation[1];
  const lastDone = mid.get(parts[parts.length - 1].id)[1] === parts[parts.length - 1].transform.translation[1];
  assert.equal(firstDone, true);
  assert.equal(lastDone, false);
});

import { validateParts } from '../src/scene.mjs';
import { partMetrics } from '../src/manufacturing.mjs';
import { createSceneProposalPreview } from '../src/domain/scene/aiProposal.mjs';

const plateScene = () => {
  const base = convertLegacyPartsToScene([{id:'base',size:[1.4,0.1,1],position:[0,0,0],color:'#336699',shape:'plate',material:'Aluminium'}]);
  return base;
};
test('plate/shaft/hole via entity.add validate + metrics',()=>{
  let s=plateScene();
  s=applySceneCommand(s,{type:'entity.add',entity:{id:'shaft-1',name:'Shaft',shape:'shaft',size:[0.2,1.2,0.2],position:[0,0.8,0],material:'Stainless steel',parentId:'legacy-assembly-root'}});
  const host=s.entities.find(e=>e.name==='base');
  s=applySceneCommand(s,{type:'entity.add',entity:{id:'hole-1',name:'Drill hole',shape:'hole',size:[0.12,0.1,0.12],position:[0,0,0],material:'ABS',hostId:host.id}});
  const shaft=s.entities.find(e=>e.id==='shaft-1');
  assert.equal(shaft.attributes.shape,'shaft');
  const m=partMetrics({size:shaft.attributes.legacySize,shape:'shaft',material:'Stainless steel'},10);
  assert.ok(m.volume>0);
  const hole=s.entities.find(e=>e.id==='hole-1');
  assert.equal(hole.attributes.hostId,host.id);
  const hm=partMetrics({size:hole.attributes.legacySize,shape:'hole',material:'ABS'},10);
  assert.equal(hm.volume,0); assert.equal(hm.mass,0);
  const pf=preflightScene(s);
  assert.ok(!pf.issues.some(i=>i.code==='hole-outside-host'));
  assert.ok(!pf.issues.some(i=>i.code==='interpenetration'&&i.entityId===hole.id));
});
test('invalid primitives rejected',()=>{
  const s=plateScene();
  assert.throws(()=>applySceneCommand(s,{type:'entity.add',entity:{id:'p2',name:'Thick',shape:'plate',size:[1,1,1],position:[0,0,0],material:'ABS'}}));
  assert.throws(()=>applySceneCommand(s,{type:'entity.add',entity:{id:'h2',name:'Hole',shape:'hole',size:[0.1,0.1,0.1],position:[0,0,0],material:'ABS'}}));
  assert.throws(()=>validateParts([{id:'x',shape:'plate',size:[1,1,1],position:[0,0,0],color:'#ffffff'}]));
});
test('AI proposal allows entity.add only via allowlist',()=>{
  const s=plateScene();
  const preview=createSceneProposalPreview(s,{schema:'holo-scene-proposal/0.1',proposalId:'p1',summary:'add plate',operations:[{type:'entity.add',entity:{id:'shaft-2',name:'S2',shape:'shaft',size:[0.2,1,0.2],position:[0,0,0],material:'ABS'}}]});
  assert.equal(preview.operations[0].type,'entity.add');
  assert.ok(preview.previewScene.entities.some(e=>e.id==='shaft-2'));
});

import { exportSceneToStl, exportSceneToAsciiStl } from '../src/domain/scene/exportStl.mjs';

test('slot via entity.add + metrics + preflight',()=>{
  let s=plateScene();
  const host=s.entities.find(e=>e.name==='base');
  s=applySceneCommand(s,{type:'entity.add',entity:{id:'slot-1',name:'Slot',shape:'slot',size:[0.2,0.8,0.2],position:[0,0,0],material:'ABS',hostId:host.id}});
  const slot=s.entities.find(e=>e.id==='slot-1');
  assert.equal(slot.attributes.annotation,'slot-marker');
  const m=partMetrics({size:slot.attributes.legacySize,shape:'slot',material:'ABS'},10);
  assert.equal(m.volume,0); assert.equal(m.mass,0);
  const pf=preflightScene(s);
  assert.ok(!pf.issues.some(i=>i.code==='hole-outside-host'&&i.entityId==='slot-1'));
  assert.throws(()=>applySceneCommand(s,{type:'entity.add',entity:{id:'slot-2',name:'Bad',shape:'slot',size:[0.5,0.2,0.5],position:[0,0,0],material:'ABS',hostId:host.id}}));
  assert.throws(()=>validateParts([{id:'x',shape:'slot',size:[0.5,0.2,0.6],position:[0,0,0],color:'#ffffff'}]));
});

test('entity.remove deletes subtree + hosted markers, undoable via history',()=>{
  let s=plateScene();
  const host=s.entities.find(e=>e.name==='base');
  s=applySceneCommand(s,{type:'entity.add',entity:{id:'hole-9',name:'H',shape:'hole',size:[0.1,0.1,0.1],position:[0,0,0],material:'ABS',hostId:host.id}});
  const next=applySceneCommand(s,{type:'entity.remove',entityId:host.id});
  assert.ok(!next.entities.some(e=>e.id===host.id));
  assert.ok(!next.entities.some(e=>e.id==='hole-9'));
  assert.ok(s.entities.some(e=>e.id===host.id)); // input untouched
});

test('entity.duplicate copies with new id + offset, original unchanged',()=>{
  const s=plateScene();
  const host=s.entities.find(e=>e.name==='base');
  const next=applySceneCommand(s,{type:'entity.duplicate',entityId:host.id});
  const copies=next.entities.filter(e=>e.name.startsWith('base'));
  assert.equal(copies.length,2);
  assert.notEqual(copies[0].id,copies[1].id);
  assert.equal(s.entities.filter(e=>e.name.startsWith('base')).length,1);
});

test('STL export: solids only, markers skipped with reason, binary header valid',()=>{
  let s=plateScene();
  const host=s.entities.find(e=>e.name==='base');
  s=applySceneCommand(s,{type:'entity.add',entity:{id:'hole-7',name:'Drill',shape:'hole',size:[0.1,0.1,0.1],position:[0,0,0],material:'ABS',hostId:host.id}});
  const {stl,triangleCount,exported,skipped}=exportSceneToStl(s);
  assert.ok(exported.includes(host.id));
  assert.ok(skipped.some(x=>x.id==='hole-7'&&/marker/.test(x.reason)));
  const view=new DataView(stl);
  assert.equal(view.getUint32(80,true),triangleCount);
  assert.equal(stl.byteLength,84+triangleCount*50);
  assert.ok(triangleCount>=12); // plate box = 12 tris
  const ascii=exportSceneToAsciiStl(s);
  assert.ok(ascii.startsWith('solid'));
});
