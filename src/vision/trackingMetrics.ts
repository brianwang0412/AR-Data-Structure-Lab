/** Per-hand telemetry describes the current result, never historical identities.
 * Keep the flat hand-N keys for the existing Monitor snapshot format.
 * This does not reset gesture state, hand identities or scene data.
 */
export function clearHandMetrics(metrics: Record<string, unknown>): void {
  for (const key of Object.keys(metrics)) {
    if (/^hand-\d+$/.test(key)) delete metrics[key];
  }
  metrics.hands = 0;
}
