/** Native session ids increase monotonically; an event from an older session must never overwrite newer state. */
export function isStaleSession(eventSessionId: number | null, currentSessionId: number | null | undefined): boolean {
  if (eventSessionId === null || currentSessionId == null) return false;
  return eventSessionId < currentSessionId;
}
