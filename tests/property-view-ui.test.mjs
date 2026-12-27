import test from 'node:test';
import assert from 'node:assert/strict';
import { createReferenceApartment } from '../src/domain/property/referenceApartment.mjs';
import { computeSolarPosition, solarDeclinationDeg } from '../src/domain/property/solarPosition.mjs';
import { createGuidedTour, findTourPath, tourCaptionForRoom } from '../src/domain/property/guidedTour.mjs';
import { matchVoiceCommand, VOICE_COMMANDS } from '../src/domain/property/voiceCommands.mjs';
import { createPropertyLayers, withLayerEnabled, isLayerEnabled, layerSummary } from '../src/property/propertyLayers.mjs';
import { parsePropertyViewHash, buildPropertyViewHash } from '../src/property/propertyViewHash.mjs';

test('solar: noon altitude at equator on equinox is ~90 deg, midnight below horizon', () => {
  const noon = computeSolarPosition({ latitudeDeg: 0, dayOfYear: 80, hour: 12 });
  assert.ok(noon.altitudeDeg > 85, `equator equinox noon altitude ${noon.altitudeDeg}`);
  assert.equal(noon.isDaytime, true);
  const midnight = computeSolarPosition({ latitudeDeg: 0, dayOfYear: 80, hour: 0 });
  assert.ok(midnight.altitudeDeg < 0);
  assert.equal(midnight.isDaytime, false);
  assert.equal(midnight.intensityScale, 0);
});

test('solar: declination extremes and morning/evening azimuth', () => {
  assert.ok(Math.abs(solarDeclinationDeg(172)) > 20); // June solstice ~ +23.45
  assert.ok(Math.abs(solarDeclinationDeg(355)) > 20); // December solstice ~ -23.45
  const morning = computeSolarPosition({ latitudeDeg: 28.6, dayOfYear: 172, hour: 8 });
  const evening = computeSolarPosition({ latitudeDeg: 28.6, dayOfYear: 172, hour: 16 });
  assert.ok(morning.azimuthDeg < 180, `morning azimuth ${morning.azimuthDeg} should be east side`);
  assert.ok(evening.azimuthDeg > 180, `evening azimuth ${evening.azimuthDeg} should be west side`);
  const mag = Math.hypot(...morning.direction);
  assert.equal(mag.toFixed(6), '1.000000');
});

test('solar: validation rejects bad inputs', () => {
  assert.throws(() => computeSolarPosition({ latitudeDeg: 999, dayOfYear: 1, hour: 12 }), RangeError);
  assert.throws(() => computeSolarPosition({ latitudeDeg: 0, dayOfYear: 0, hour: 12 }), RangeError);
  assert.throws(() => computeSolarPosition({ latitudeDeg: 0, dayOfYear: 1, hour: 25 }), RangeError);
});

test('tour: entry first, BFS room order, captions mention doors', () => {
  const property = createReferenceApartment();
  const tour = createGuidedTour(property);
  assert.equal(tour.stops[0].roomId, 'living');
  assert.equal(tour.stops.length, 4);
  assert.match(tourCaptionForRoom(tour, 0), /Living room/);
  assert.equal(typeof tour.stops[0].centre[0], 'number');
});

test('tour: findTourPath over traversable openings only', () => {
  const property = createReferenceApartment();
  const path = findTourPath(property, 'living', 'kitchen');
  assert.deepEqual(path, ['living', 'kitchen']);
  // bathroom door starts closed (isOpen:false) so kitchen->bathroom has no path
  assert.deepEqual(findTourPath(property, 'kitchen', 'bathroom'), []);
});

test('layers: defaults, immutable toggle, unknown layer throws', () => {
  const layers = createPropertyLayers();
  assert.equal(isLayerEnabled(layers, 'furniture'), true);
  assert.equal(isLayerEnabled(layers, 'dimensions'), false);
  const next = withLayerEnabled(layers, 'dimensions', true);
  assert.equal(isLayerEnabled(next, 'dimensions'), true);
  assert.equal(isLayerEnabled(layers, 'dimensions'), false, 'input must not be mutated');
  assert.throws(() => withLayerEnabled(layers, 'nope', true), /unknown property layer/);
  assert.match(layerSummary(next), /dimensions:on/);
});

test('view hash: round-trips floor/camera/mode/selection/layers', () => {
  const hash = buildPropertyViewHash({
    propertyId: 'reference-apartment-01', floor: 1, camera: [4.5, 8.5, 11],
    visualMode: 'blueprint', selection: 'living', layers: ['furniture', 'roomLabels'], walkMode: false,
  });
  assert.match(hash, /^#\/property\?/);
  const parsed = parsePropertyViewHash(hash);
  assert.equal(parsed.propertyId, 'reference-apartment-01');
  assert.equal(parsed.floor, 1);
  assert.deepEqual(parsed.camera, [4.5, 8.5, 11]);
  assert.equal(parsed.visualMode, 'blueprint');
  assert.equal(parsed.selection, 'living');
  assert.deepEqual(parsed.layers, ['furniture', 'roomLabels']);
  assert.equal(parsePropertyViewHash('#/other'), null);
  assert.equal(parsePropertyViewHash(''), null);
});

test('voice: fixed commands resolve, doors are edits, unknown is null', () => {
  const context = {
    rooms: [{ id: 'kitchen', name: 'Kitchen' }, { id: 'living', name: 'Living room' }],
    openings: [{ id: 'bedroom-door' }, { id: 'bathroom-door' }],
  };
  assert.deepEqual(matchVoiceCommand('go to kitchen', context), { type: 'gotoRoom', roomId: 'kitchen', phrase: 'go to kitchen' });
  assert.equal(matchVoiceCommand('show dimensions').type, 'layer');
  assert.equal(matchVoiceCommand('blueprint view').mode, 'blueprint');
  const door = matchVoiceCommand('open bedroom-door', context);
  assert.equal(door.type, 'edit');
  assert.equal(door.action, 'openDoor');
  assert.equal(matchVoiceCommand('launch the rockets', context), null);
  assert.equal(matchVoiceCommand('go to dungeon', context).type, 'unknown');
  assert.ok(VOICE_COMMANDS.length >= 10);
});
