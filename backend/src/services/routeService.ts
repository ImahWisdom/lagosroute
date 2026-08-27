import { getSession } from "../config/db";

export interface RouteOption {
  hubs: { id: string; name: string }[];
  legs: { distanceKm: number; avgMinutes: number; congestion: string }[];
  totalDistanceKm: number;
  totalMinutes: number;
  hopCount: number;
}

/**
 * Multi-hop traversal: finds up to 3 alternate routes between two hubs across the
 * CONNECTS_TO road network (2-5 hops), optionally excluding any leg flagged as
 * high-congestion. This is the kind of query a relational schema makes painful —
 * it would need a recursive CTE just to walk the graph, then re-derive path shape
 * and per-path aggregates on top of that.
 */
export async function findRoutes(
  fromId: string,
  toId: string,
  avoidCongested: boolean,
  maxHops = 5
): Promise<RouteOption[]> {
  const session = getSession();
  try {
    // maxHops is a validated integer (clamped in the route handler), not user text,
    // so it's safe to interpolate — Cypher does not support parameters inside a
    // variable-length relationship range (e.g. *1..$n is not valid syntax).
    const safeMaxHops = Math.min(Math.max(1, Math.floor(maxHops)), 6);

    const result = await session.run(
      `MATCH path = (start:Hub {id: $fromId})-[:CONNECTS_TO*1..${safeMaxHops}]-(end:Hub {id: $toId})
       WHERE ($avoidCongested = false OR ALL(rel IN relationships(path) WHERE rel.congestion <> 'high'))
       WITH path,
            reduce(d = 0.0, rel IN relationships(path) | d + rel.distance_km) AS totalDistance,
            reduce(t = 0, rel IN relationships(path) | t + rel.avg_minutes) AS totalMinutes
       RETURN [n IN nodes(path) | {id: n.id, name: n.name}] AS hubs,
              [rel IN relationships(path) | {distanceKm: rel.distance_km, avgMinutes: rel.avg_minutes, congestion: rel.congestion}] AS legs,
              totalDistance, totalMinutes
       ORDER BY totalDistance ASC
       LIMIT 3`,
      { fromId, toId, avoidCongested }
    );

    return result.records.map((rec) => {
      const hubs = rec.get("hubs") as { id: string; name: string }[];
      const legs = rec.get("legs") as { distanceKm: number; avgMinutes: number; congestion: string }[];
      return {
        hubs,
        legs,
        totalDistanceKm: rec.get("totalDistance"),
        totalMinutes: rec.get("totalMinutes"),
        hopCount: legs.length,
      };
    });
  } finally {
    await session.close();
  }
}
