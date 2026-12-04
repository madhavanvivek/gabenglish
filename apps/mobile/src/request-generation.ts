/** Monotonic request tokens prevent older async responses from overwriting newer screen state. */
export interface RequestGeneration {
  current: number;
}

export function beginRequestGeneration(state: RequestGeneration): number {
  state.current += 1;
  return state.current;
}

export function isRequestGenerationCurrent(state: RequestGeneration, generation: number): boolean {
  return state.current === generation;
}

export function invalidateRequestGeneration(state: RequestGeneration): void {
  state.current += 1;
}
