// Undo/redo history as pure transitions over an array of revisions.
// State: { past: Part[][], present: Part[], future: Part[][] }
//   - push(next): append next as present, clear future (new branch kills redo)
//   - undo():     present <- last of past, old present goes to front of future
//   - redo():     present <- first of future, old present appended to past
// Pure + testable; the UI wraps these in useState.

export function initHistory(first) {
  return { past: [], present: first, future: [] };
}

export function pushHistory(state, next, limit = 50) {
  return {
    past: [...state.past, state.present].slice(-limit),
    present: next,
    future: [],
  };
}

export function undoHistory(state) {
  if (state.past.length === 0) return state;
  return {
    past: state.past.slice(0, -1),
    present: state.past[state.past.length - 1],
    future: [state.present, ...state.future],
  };
}

export function redoHistory(state) {
  if (state.future.length === 0) return state;
  return {
    past: [...state.past, state.present],
    present: state.future[0],
    future: state.future.slice(1),
  };
}

export const canUndo = s => s.past.length > 0;
export const canRedo = s => s.future.length > 0;
export const revisionNumber = s => s.past.length + 1;
