import { moveWalkthroughPlayer } from './walkthroughCollision.mjs';

const EPSILON = 1e-8;

function pointOnSegment(point, a, b) {
  const cross = (point[0] - a[0]) * (b[1] - a[1]) - (point[1] - a[1]) * (b[0] - a[0]);
  if (Math.abs(cross) > EPSILON) return false;
  const dot = (point[0] - a[0]) * (point[0] - b[0]) + (point[1] - a[1]) * (point[1] - b[1]);
  return dot <= EPSILON;
}

function pointInPolygon(point, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j];
    const b = points[i];
    if (pointOnSegment(point, a, b)) return true;
    const intersects = ((a[1] > point[1]) !== (b[1] > point[1]))
      && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0];
    if (intersects) inside = !inside;
  }
  return inside;
}

function roomAt(property, position) {
  return property.rooms.find((room) => pointInPolygon(position, room.boundary.points)) ?? null;
}

function finitePair(value, label) {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite)) {
    throw new TypeError(`${label} must be a finite [x,z] pair`);
  }
}

/**
 * Advance a keyboard/mouse first-person controller on a single storey.
 * State position is [x,z] metres; yaw/pitch are radians. The caller owns rendering.
 * This controller deliberately does not invent stair, ramp or multi-floor support.
 */
export function stepFirstPersonController(property, state, input, options = {}) {
  if (!property || !Array.isArray(property.rooms) || !Array.isArray(property.walls)) {
    throw new TypeError('property must contain rooms and walls');
  }
  finitePair(state?.position, 'state.position');
  if (![state.yaw, state.pitch, input?.forward, input?.strafe, input?.yawDelta, input?.pitchDelta, input?.deltaSeconds].every(Number.isFinite)) {
    throw new TypeError('controller angles and input values must be finite');
  }
  const dt = input.deltaSeconds;
  if (dt < 0 || dt > 0.1) throw new RangeError('deltaSeconds must be between 0 and 0.1');
  const speed = options.walkSpeed ?? 2.0;
  const cameraHeight = options.cameraHeight ?? 1.62;
  const pitchLimit = options.pitchLimit ?? 1.35;
  if (![speed, cameraHeight, pitchLimit].every(Number.isFinite) || speed <= 0 || cameraHeight <= 0 || pitchLimit <= 0 || pitchLimit >= Math.PI / 2) {
    throw new RangeError('invalid controller options');
  }

  const currentRoom = roomAt(property, state.position);
  if (!currentRoom) throw new RangeError('player position is outside all walkable rooms');
  const yaw = state.yaw + input.yawDelta;
  const pitch = Math.max(-pitchLimit, Math.min(pitchLimit, state.pitch + input.pitchDelta));
  const forward = Math.max(-1, Math.min(1, input.forward));
  const strafe = Math.max(-1, Math.min(1, input.strafe));
  const magnitude = Math.hypot(forward, strafe);
  const scale = magnitude > 1 ? 1 / magnitude : 1;
  const dx = (Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed * dt * scale;
  const dz = (-Math.cos(yaw) * forward + Math.sin(yaw) * strafe) * speed * dt * scale;

  const tryMove = (delta) => {
    const moved = moveWalkthroughPlayer(property, state.position, delta, options);
    return roomAt(property, moved.position) ? moved : null;
  };
  let moved = tryMove([dx, dz]);
  if (!moved) {
    const xMove = tryMove([dx, 0]);
    const zMove = tryMove([0, dz]);
    moved = xMove && zMove
      ? (Math.hypot(xMove.position[0] - state.position[0], xMove.position[1] - state.position[1])
        >= Math.hypot(zMove.position[0] - state.position[0], zMove.position[1] - state.position[1]) ? xMove : zMove)
      : (xMove ?? zMove ?? { position: [...state.position], segments: [], steps: 0 });
  }

  const room = roomAt(property, moved.position) ?? currentRoom;
  const floorElevation = room.floorElevation ?? 0;
  const ceilingHeight = room.ceilingHeight;
  const eyeHeight = floorElevation + Math.min(cameraHeight, Math.max(0.5, ceilingHeight - 0.15));
  return {
    position: moved.position,
    yaw,
    pitch,
    eyeHeight,
    roomId: room.id,
    collisionSegments: moved.segments,
    substeps: moved.steps
  };
}
