import { getSession } from "../config/db";

export interface HubSummary {
  id: string;
  name: string;
  lat: number;
  lng: number;
  zones: string[];
  riderCount: number;
}

/** All hubs, with the zones each one serves and how many riders are stationed there. */
export async function listHubs(): Promise<HubSummary[]> {
  const session = getSession();
  try {
    const result = await session.run(
      `MATCH (h:Hub)
       OPTIONAL MATCH (h)-[:SERVES]->(z:Zone)
       OPTIONAL MATCH (r:Rider)-[:STATIONED_AT]->(h)
       RETURN h.id AS id, h.name AS name, h.lat AS lat, h.lng AS lng,
              collect(DISTINCT z.name) AS zones,
              count(DISTINCT r) AS riderCount
       ORDER BY h.name`
    );
    return result.records.map((rec) => ({
      id: rec.get("id"),
      name: rec.get("name"),
      lat: rec.get("lat"),
      lng: rec.get("lng"),
      zones: rec.get("zones"),
      riderCount: rec.get("riderCount").toNumber ? rec.get("riderCount").toNumber() : rec.get("riderCount"),
    }));
  } finally {
    await session.close();
  }
}

export interface HubLink {
  fromId: string;
  toId: string;
  distanceKm: number;
  avgMinutes: number;
  congestion: string;
}

/** The full road-network edge list, used to draw the hub map on the frontend. */
export async function listHubLinks(): Promise<HubLink[]> {
  const session = getSession();
  try {
    const result = await session.run(
      `MATCH (a:Hub)-[r:CONNECTS_TO]->(b:Hub)
       WHERE a.id < b.id
       RETURN a.id AS fromId, b.id AS toId, r.distance_km AS distanceKm,
              r.avg_minutes AS avgMinutes, r.congestion AS congestion`
    );
    return result.records.map((rec) => ({
      fromId: rec.get("fromId"),
      toId: rec.get("toId"),
      distanceKm: rec.get("distanceKm"),
      avgMinutes: rec.get("avgMinutes"),
      congestion: rec.get("congestion"),
    }));
  } finally {
    await session.close();
  }
}
