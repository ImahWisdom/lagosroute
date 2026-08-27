import type { Hub } from "./api";

export const MAP_WIDTH = 760;
export const MAP_HEIGHT = 460;
const PADDING = 60;

/** Projects hub lat/lng onto the SVG viewBox, preserving relative geography. */
export function projectHubs(hubs: Hub[]): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (hubs.length === 0) return positions;

  const lats = hubs.map((h) => h.lat);
  const lngs = hubs.map((h) => h.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const latRange = maxLat - minLat || 1;
  const lngRange = maxLng - minLng || 1;

  for (const hub of hubs) {
    const x = PADDING + ((hub.lng - minLng) / lngRange) * (MAP_WIDTH - PADDING * 2);
    // invert y: higher latitude = further north = higher on screen
    const y = PADDING + (1 - (hub.lat - minLat) / latRange) * (MAP_HEIGHT - PADDING * 2);
    positions.set(hub.id, { x, y });
  }

  return positions;
}
