/**
 * Wraps global fetch so every Supabase Auth/REST request is bounded by a timeout
 * while still honoring caller-supplied cancellation signals.
 */
export function composeTimeoutFetch(timeoutMs: number): typeof fetch {
  return (input, init) => {
    const signals = [init?.signal, AbortSignal.timeout(timeoutMs)].filter(
      (signal): signal is AbortSignal => Boolean(signal),
    );
    const signal = signals.length === 1 ? signals[0] : AbortSignal.any(signals);
    return fetch(input, { ...init, signal });
  };
}
