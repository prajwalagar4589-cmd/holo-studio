import { validateRoomTrace } from './planTraceWorkflow.mjs';

const MODES = new Set(['calibrate', 'rooms', 'openings']);
const MAX_POINTS = 2000;

function text(value, label, max = 240, allowEmpty = false) {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) {
    throw new TypeError(`${label} must be a string of at most ${max} characters`);
  }
  return value;
}

function point(value, label, imageSize = null) {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite)) {
    throw new TypeError(`${label} must be a finite [x,y] point`);
  }
  if (imageSize && (value[0] < 0 || value[1] < 0 || value[0] > imageSize.width || value[1] > imageSize.height)) {
    throw new RangeError(`${label} must be inside the floor-plan image`);
  }
  return [value[0], value[1]];
}

function pointList(value, label, imageSize = null, min = 0) {
  if (!Array.isArray(value) || value.length < min || value.length > MAX_POINTS) {
    throw new RangeError(`${label} must contain ${min}–${MAX_POINTS} points`);
  }
  return value.map((item, index) => point(item, `${label}[${index}]`, imageSize));
}

function transform(value) {
  if (value === null || value === undefined) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || !Number.isFinite(value.metersPerPixel) || value.metersPerPixel <= 0
      || !Number.isFinite(value.rotationRadians)) throw new TypeError('Invalid saved plan transform');
  const imageOrigin = point(value.imageOrigin, 'transform.imageOrigin');
  const worldOrigin = point(value.worldOrigin, 'transform.worldOrigin');
  if (value.coordinateConvention !== 'image-x-right-y-down_to_world-x-right-z-forward') {
    throw new TypeError('Unsupported saved plan coordinate convention');
  }
  return {
    metersPerPixel: value.metersPerPixel,
    imageOrigin,
    worldOrigin,
    rotationRadians: value.rotationRadians,
    coordinateConvention: value.coordinateConvention,
    evidenceStatus: value.evidenceStatus === 'measured' ? 'measured' : 'inferred',
    scaleSource: text(value.scaleSource ?? 'unknown', 'transform.scaleSource', 80)
  };
}

/** Validate the serializable portion of a floor-plan tracing editor session. */
export function createPropertyTraceSession(input) {
  if (input === null || input === undefined) return null;
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.schemaVersion !== 1) {
    throw new TypeError('Unsupported property trace-session format');
  }
  const imageSize = input.imageSize;
  let size = null;
  if (imageSize !== null && imageSize !== undefined) {
    if (!imageSize || !Number.isFinite(imageSize.width) || !Number.isFinite(imageSize.height)
        || imageSize.width <= 0 || imageSize.height <= 0 || imageSize.width > 100000 || imageSize.height > 100000) {
      throw new RangeError('Invalid saved floor-plan image dimensions');
    }
    size = { width: imageSize.width, height: imageSize.height };
  }
  if (!MODES.has(input.mode)) throw new TypeError('Invalid floor-plan editor mode');
  const rooms = input.rooms ?? [];
  if (!Array.isArray(rooms) || rooms.length > 100) throw new RangeError('Saved trace session supports at most 100 rooms');
  const ids = new Set();
  const safeRooms = rooms.map((room, index) => {
    if (!room || typeof room.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(room.id) || ids.has(room.id)) {
      throw new TypeError(`Invalid or duplicate room ID at index ${index}`);
    }
    ids.add(room.id);
    const name = text(room.name, `rooms[${index}].name`, 64);
    const pixelBoundary = validateRoomTrace(room.pixelBoundary, size);
    return { id: room.id, name, pixelBoundary };
  });
  const measurements = input.measurements ?? [];
  if (!Array.isArray(measurements) || measurements.length > 1000) throw new RangeError('Saved trace session supports at most 1000 scale observations');
  const safeMeasurements = measurements.map((item, index) => {
    if (!item || !Number.isFinite(item.knownLengthMeters) || item.knownLengthMeters <= 0 || item.knownLengthMeters > 100000) {
      throw new RangeError(`Invalid known length in measurement ${index}`);
    }
    const pixelStart = point(item.pixelStart, `measurements[${index}].pixelStart`, size);
    const pixelEnd = point(item.pixelEnd, `measurements[${index}].pixelEnd`, size);
    const pixelDistance = Math.hypot(pixelEnd[0] - pixelStart[0], pixelEnd[1] - pixelStart[1]);
    if (pixelDistance <= 0) throw new Error(`Measurement ${index} has identical endpoints`);
    return { pixelStart, pixelEnd, pixelDistance, knownLengthMeters: item.knownLengthMeters };
  });
  const entryRoomId = text(input.entryRoomId ?? '', 'entryRoomId', 80, true);
  const selectedRoomId = text(input.selectedRoomId ?? '', 'selectedRoomId', 80, true);
  if (entryRoomId && !ids.has(entryRoomId)) throw new Error('Saved entry room does not exist');
  if (selectedRoomId && !ids.has(selectedRoomId)) throw new Error('Saved selected room does not exist');
  const openingType = input.openingType ?? 'door';
  if (!['door', 'window'].includes(openingType)) throw new TypeError('Invalid opening type');
  const openingNumber = input.openingNumber ?? 1;
  if (!Number.isSafeInteger(openingNumber) || openingNumber < 1 || openingNumber > 100000) throw new RangeError('Invalid next opening number');
  return {
    schemaVersion: 1,
    imageName: text(input.imageName ?? 'floor-plan', 'imageName', 240),
    imageSize: size,
    mode: input.mode,
    knownLength: text(input.knownLength ?? '5', 'knownLength', 24, true),
    calibrationPoints: pointList(input.calibrationPoints ?? [], 'calibrationPoints', size),
    measurements: safeMeasurements,
    roomName: text(input.roomName ?? 'Room', 'roomName', 64),
    rooms: safeRooms,
    selectedRoomId,
    roomPoints: pointList(input.roomPoints ?? [], 'roomPoints', size),
    entryRoomId,
    transform: transform(input.transform),
    selectedWallId: text(input.selectedWallId ?? '', 'selectedWallId', 80, true),
    openingType,
    openingPoints: pointList(input.openingPoints ?? [], 'openingPoints', size),
    openingNumber
  };
}
