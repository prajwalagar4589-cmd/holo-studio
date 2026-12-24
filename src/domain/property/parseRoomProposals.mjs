import { validateRoomTrace } from './planTraceWorkflow.mjs';

const MAX_ROOMS = 100;
const MAX_VERTICES_PER_ROOM = 500;
const MAX_WARNINGS = 50;

/**
 * Treat vision-model output as untrusted geometry. Coordinates must be normalized
 * to the source image and every polygon must pass the same validator as manual traces.
 */
export function parseRoomProposals(data, imageSize) {
  if (!imageSize || !Number.isFinite(imageSize.width) || imageSize.width <= 0
      || !Number.isFinite(imageSize.height) || imageSize.height <= 0) {
    throw new RangeError('A valid source image size is required to validate AI room proposals');
  }
  if (!data || typeof data !== 'object' || data.schemaVersion !== 1
      || !Array.isArray(data.rooms) || data.rooms.length === 0) {
    throw new TypeError('Local vision model returned no usable room proposals');
  }
  if (data.rooms.length > MAX_ROOMS) throw new RangeError(`AI room proposal count exceeds the ${MAX_ROOMS}-room limit`);

  const proposals = data.rooms.map((room, index) => {
    if (!room || typeof room !== 'object' || !Array.isArray(room.polygon)
        || room.polygon.length < 3 || room.polygon.length > MAX_VERTICES_PER_ROOM) {
      throw new TypeError(`AI room proposal ${index + 1} has an invalid polygon`);
    }
    const normalized = room.polygon.map((point, pointIndex) => {
      if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)
          || point[0] < 0 || point[0] > 1 || point[1] < 0 || point[1] > 1) {
        throw new RangeError(`AI room proposal ${index + 1}, point ${pointIndex + 1} must use normalized coordinates between 0 and 1`);
      }
      return [point[0] * imageSize.width, point[1] * imageSize.height];
    });
    return {
      id: `proposal-${index + 1}`,
      name: typeof room.name === 'string' && room.name.trim()
        ? room.name.trim().slice(0, 64) : `Room ${index + 1}`,
      pixelBoundary: validateRoomTrace(normalized, imageSize)
    };
  });

  const warnings = Array.isArray(data.warnings)
    ? data.warnings.filter((warning) => typeof warning === 'string').slice(0, MAX_WARNINGS).map((warning) => warning.slice(0, 500))
    : [];
  return { proposals, warnings };
}
