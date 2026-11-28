/** True when the pin is more than 1e-6 degrees from the map's marker (a drag rounds to 6 dp, so a drag stays inside this). */
export function needsRecentre(cur: { lat: number; lng: number }, lat: number, lng: number): boolean {
  return Math.abs(cur.lat - lat) > 1e-6 || Math.abs(cur.lng - lng) > 1e-6;
}
