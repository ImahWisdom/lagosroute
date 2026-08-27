import { getSession } from "../config/db";

export interface ZoneSummary {
  id: string;
  name: string;
  customerCount: number;
  servingHubs: string[];
}

export async function listZones(): Promise<ZoneSummary[]> {
  const session = getSession();
  try {
    const result = await session.run(
      `MATCH (z:Zone)
       OPTIONAL MATCH (c:Customer)-[:LOCATED_IN]->(z)
       OPTIONAL MATCH (h:Hub)-[:SERVES]->(z)
       RETURN z.id AS id, z.name AS name,
              count(DISTINCT c) AS customerCount,
              collect(DISTINCT h.name) AS servingHubs
       ORDER BY z.name`
    );
    return result.records.map((rec) => ({
      id: rec.get("id"),
      name: rec.get("name"),
      customerCount: toNum(rec.get("customerCount")),
      servingHubs: rec.get("servingHubs"),
    }));
  } finally {
    await session.close();
  }
}

export interface ReachableZone {
  zoneId: string;
  zoneName: string;
  hopCount: number;
}

/** Zones reachable from a hub within N hops of the road network — a classic graph-native question. */
export async function reachableZones(hubId: string, maxHops: number): Promise<ReachableZone[]> {
  const session = getSession();
  try {
    const safeMaxHops = Math.min(Math.max(1, Math.floor(maxHops)), 6);
    const result = await session.run(
      `MATCH (start:Hub {id: $hubId})
       MATCH path = (start)-[:CONNECTS_TO*1..${safeMaxHops}]-(reachable:Hub)-[:SERVES]->(z:Zone)
       WITH z, min(length(path)) AS hopCount
       RETURN z.id AS zoneId, z.name AS zoneName, hopCount
       ORDER BY hopCount ASC, zoneName ASC`,
      { hubId }
    );
    return result.records.map((rec) => ({
      zoneId: rec.get("zoneId"),
      zoneName: rec.get("zoneName"),
      hopCount: toNum(rec.get("hopCount")),
    }));
  } finally {
    await session.close();
  }
}

function toNum(v: unknown): number {
  // @ts-expect-error neo4j Integer has toNumber(); plain JS numbers pass through
  return v && typeof v.toNumber === "function" ? v.toNumber() : (v as number);
}
