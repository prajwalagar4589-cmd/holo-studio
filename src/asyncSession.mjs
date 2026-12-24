/** Generation gate for asynchronous work that may be cancelled and restarted. */
export function createAsyncSessionGate() {
  let generation = 0;
  return {
    begin() {
      generation += 1;
      return generation;
    },
    isCurrent(token) {
      return Number.isInteger(token) && token === generation;
    },
    invalidate() {
      generation += 1;
      return generation;
    }
  };
}
