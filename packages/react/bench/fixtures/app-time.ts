/**
 * Time spent in the app's own logic (Ship's state and its `items`, and its
 * wrapper's `toNodeDefs`), as opposed to the library's: added up on the page
 * while a step runs, so `bench:boot` can say how much of a step was the app's.
 */
declare global {
  var __appMs: number | undefined
  var __wrapperMs: number | undefined
}

/** Adds the time since `start` (a `performance.now()`) to the app's. */
export function addAppTime(start: number) {
  globalThis.__appMs = (globalThis.__appMs ?? 0) + performance.now() - start
}

/** Runs `work` as the app's own. */
export function asApp<T>(work: () => T): T {
  const start = performance.now()
  try {
    return work()
  } finally {
    addAppTime(start)
  }
}

/**
 * Runs `work` as Ship's wrapper's own (its virtualized list's rows, offsets
 * and registrations, `VirtualRows`): neither the app's nor the library's.
 */
export function asWrapper<T>(work: () => T): T {
  const start = performance.now()
  try {
    return work()
  } finally {
    globalThis.__wrapperMs =
      (globalThis.__wrapperMs ?? 0) + performance.now() - start
  }
}
