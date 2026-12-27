import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, validateParts, sceneStats } from '../src/scene.mjs';

const vehicles = ['hypercar', 'kestrel', 'f22'];

test('all three wireframe vehicle scenes exist and validate', () => {
  for (const key of vehicles) {
    const scene = SCENES[key];
    assert.ok(scene, `missing scene ${key}`);
    assert.match(scene.name, /wireframe/i);
    assert.ok(scene.parts.length >= 20, `${key}: expected >=20 parts, got ${scene.parts.length}`);
    assert.equal(validateParts(scene.parts), scene.parts, `${key}: parts invalid`);
    assert.ok(scene.parts.every(p => p.wireframe === true), `${key}: every part should be wireframe`);
    assert.ok(scene.parts.every(p => p.label && p.label.length <= 60), `${key}: labels within limit`);
  }
});

test('hypercar: low, wide, four wheels, rear wing and lights', () => {
  const parts = SCENES.hypercar.parts;
  const stats = sceneStats(parts);
  const [dx, , dz] = stats.dimensions;
  assert.ok(dz > dx, `hypercar should be longer than wide (${dx}x${dz})`);
  assert.ok(dz > 4 && dz < 5.5, `hypercar length ~4.6m, got ${dz}`);
  const ids = parts.map(p => p.id);
  for (const frag of ['hc-rear-wing', 'hc-windshield', 'hc-diffuser', 'hc-splitter'])
    assert.ok(ids.includes(frag), `missing ${frag}`);
  const wheels = parts.filter(p => p.id.startsWith('hc-wheel'));
  assert.equal(wheels.length, 4);
  assert.ok(parts.some(p => p.id.startsWith('hc-headlight')), 'headlights present');
  assert.ok(parts.some(p => p.id.startsWith('hc-exhaust')), 'exhausts present');
});

test('kestrel: wings span wider than the fuselage is long, has V-tail and gear', () => {
  const parts = SCENES.kestrel.parts;
  const stats = sceneStats(parts);
  const [dx, , dz] = stats.dimensions;
  assert.ok(dx > dz, `kestrel span should exceed length (${dx}x${dz})`);
  const ids = parts.map(p => p.id);
  for (const frag of ['ks-wing-l', 'ks-wing-r', 'ks-vtail-l', 'ks-vtail-r', 'ks-canopy', 'ks-exhaust', 'ks-nosewheel'])
    assert.ok(ids.includes(frag), `missing ${frag}`);
  assert.ok(parts.filter(p => p.id.includes('mainwheel')).length === 2, 'two main wheels');
});

test('f22: canted twin tails, twin nozzles/burners, chined nose', () => {
  const parts = SCENES.f22.parts;
  const ids = parts.map(p => p.id);
  for (const frag of ['f22-nose', 'f22-chine-l', 'f22-chine-r', 'f22-canopy', 'f22-tail-l', 'f22-tail-r', 'f22-wing-l', 'f22-wing-r'])
    assert.ok(ids.includes(frag), `missing ${frag}`);
  assert.equal(parts.filter(p => p.id.startsWith('f22-nozzle')).length, 2, 'twin nozzles');
  assert.equal(parts.filter(p => p.id.startsWith('f22-burner')).length, 2, 'twin afterburners');
  assert.ok(parts.some(p => p.id.startsWith('f22-burner') && p.emissive), 'afterburners glow');
  const stats = sceneStats(parts);
  assert.ok(stats.dimensions[0] > 5 && stats.dimensions[2] > 6, `f22 proportions plausible: ${stats.dimensions}`);
});

test('vehicle scenes are editable like any other scene (applyEdit flow)', async () => {
  const { applyEdit } = await import('../src/scene.mjs');
  const next = applyEdit(structuredClone(SCENES.hypercar.parts), { type: 'color', id: 'hc-nose', color: '#ffd23e' });
  assert.equal(next.find(p => p.id === 'hc-nose').color, '#ffd23e');
  assert.equal(validateParts(next), next);
});
