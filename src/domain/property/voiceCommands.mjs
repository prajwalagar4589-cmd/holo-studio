// Fixed voice-command list for the property studio.
//
// Commands resolve to plain actions. Anything that would change the
// scene (open/close a door, show a new draft) is returned as an
// `edit` action and must go through the existing preview → accept
// flow in the UI; this module never mutates a property.

export const VOICE_COMMANDS = [
  'go to <room>', 'show dimensions', 'hide dimensions', 'open <door>', 'close <door>',
  'start tour', 'next room', 'previous room', 'exit tour', 'walk mode', 'exit walk',
  'blueprint view', 'clay view', 'see-through walls', 'realistic view', 'sunlight on', 'sunlight off',
];

// Normalised phrases for exact-match commands (no argument).
const EXACT = new Map([
  ['show dimensions', { type: 'layer', layer: 'dimensions', enabled: true }],
  ['hide dimensions', { type: 'layer', layer: 'dimensions', enabled: false }],
  ['start tour', { type: 'tour', action: 'start' }],
  ['begin tour', { type: 'tour', action: 'start' }],
  ['next room', { type: 'tour', action: 'next' }],
  ['previous room', { type: 'tour', action: 'previous' }],
  ['exit tour', { type: 'tour', action: 'exit' }],
  ['stop tour', { type: 'tour', action: 'exit' }],
  ['walk mode', { type: 'walk', enabled: true }],
  ['start walkthrough', { type: 'walk', enabled: true }],
  ['exit walk', { type: 'walk', enabled: false }],
  ['exit walkthrough', { type: 'walk', enabled: false }],
  ['blueprint view', { type: 'visualMode', mode: 'blueprint' }],
  ['clay view', { type: 'visualMode', mode: 'clay' }],
  ['see-through walls', { type: 'visualMode', mode: 'seeThrough' }],
  ['realistic view', { type: 'visualMode', mode: 'realistic' }],
  ['sunlight on', { type: 'sun', enabled: true }],
  ['sunlight off', { type: 'sun', enabled: false }],
]);

function normalise(text) {
  return String(text ?? '').toLowerCase().trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
}

/**
 * Match a spoken/transcribed phrase against the fixed command list.
 * `context` provides room names/ids and opening ids for argument commands:
 *   { rooms: [{id, name}], openings: [{id}] }
 * Returns {type, ...} or null when nothing matches.
 */
export function matchVoiceCommand(text, context = {}) {
  const phrase = normalise(text);
  if (!phrase) return null;
  if (EXACT.has(phrase)) return { ...EXACT.get(phrase), phrase };

  const rooms = context.rooms ?? [];
  const goTo = phrase.match(/^(?:go to|take me to|show me) (.+)$/);
  if (goTo) {
    const target = goTo[1];
    const room = rooms.find((r) => r.id === target || (r.name ?? '').toLowerCase() === target)
      ?? rooms.find((r) => (r.name ?? '').toLowerCase().includes(target));
    if (room) return { type: 'gotoRoom', roomId: room.id, phrase };
    return { type: 'unknown', phrase, hint: `No room matches "${target}".` };
  }

  const door = phrase.match(/^(open|close) (.+)$/);
  if (door) {
    const target = door[2];
    const openings = context.openings ?? [];
    const opening = openings.find((o) => o.id === target) ?? openings.find((o) => o.id.includes(target));
    if (opening) return { type: 'edit', action: door[1] === 'open' ? 'openDoor' : 'closeDoor', openingId: opening.id, phrase };
    return { type: 'unknown', phrase, hint: `No door matches "${target}".` };
  }

  return null;
}
