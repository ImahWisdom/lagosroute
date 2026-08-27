import { getSession } from "../config/db";

export interface RiderAtHub {
  id: string;
  name: string;
  phone: string;
  rating: number;
  completedDeliveries: number;
}

/** Riders stationed at a given hub, with a rolled-up count of completed deliveries. */
export async function listRidersAtHub(hubId: string): Promise<RiderAtHub[]> {
  const session = getSession();
  try {
    const result = await session.run(
      `MATCH (r:Rider)-[:STATIONED_AT]->(h:Hub {id: $hubId})
       OPTIONAL MATCH (r)<-[:HANDLED_BY]-(d:Delivery {status: 'completed'})
       RETURN r.id AS id, r.name AS name, r.phone AS phone, r.rating AS rating,
              count(d) AS completedDeliveries
       ORDER BY completedDeliveries DESC`,
      { hubId }
    );
    return result.records.map((rec) => ({
      id: rec.get("id"),
      name: rec.get("name"),
      phone: rec.get("phone"),
      rating: rec.get("rating"),
      completedDeliveries: toNum(rec.get("completedDeliveries")),
    }));
  } finally {
    await session.close();
  }
}

export interface RiderRecommendation {
  id: string;
  name: string;
  rating: number;
  completedNearby: number;
  zonesCovered: string[];
  currentHub: string | null;
}

/**
 * Recommends riders for a delivery originating at `hubId`, by walking outward
 * through the hub network (0-2 hops) to nearby hubs, into the zones they serve,
 * to customers in those zones, to that rider's completed delivery history for
 * those customers. This is a 5-6 hop pattern with aggregation on top — exactly
 * the kind of "who is well-connected to this neighbourhood of the graph" question
 * a relational schema struggles with (recursive CTE for the hop-out, then a chain
 * of joins, then aggregate — versus one readable pattern here).
 */
export async function recommendRiders(hubId: string, limit = 5): Promise<RiderRecommendation[]> {
  const session = getSession();
  try {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 20);
    const result = await session.run(
      `MATCH (targetHub:Hub {id: $hubId})-[:CONNECTS_TO*0..2]-(nearbyHub:Hub)-[:SERVES]->(zone:Zone)
       MATCH (zone)<-[:LOCATED_IN]-(customer:Customer)<-[:FOR_CUSTOMER]-(delivery:Delivery {status: 'completed'})-[:HANDLED_BY]->(rider:Rider)
       OPTIONAL MATCH (rider)-[:STATIONED_AT]->(currentHub:Hub)
       RETURN rider.id AS id, rider.name AS name, rider.rating AS rating,
              count(DISTINCT delivery) AS completedNearby,
              collect(DISTINCT zone.name)[0..5] AS zonesCovered,
              head(collect(DISTINCT currentHub.name)) AS currentHub
       ORDER BY completedNearby DESC, rating DESC
       LIMIT ${safeLimit}`,
      { hubId }
    );
    return result.records.map((rec) => ({
      id: rec.get("id"),
      name: rec.get("name"),
      rating: rec.get("rating"),
      completedNearby: toNum(rec.get("completedNearby")),
      zonesCovered: rec.get("zonesCovered"),
      currentHub: rec.get("currentHub") ?? null,
    }));
  } finally {
    await session.close();
  }
}

function toNum(v: unknown): number {
  // @ts-expect-error neo4j Integer has toNumber(); plain JS numbers pass through
  return v && typeof v.toNumber === "function" ? v.toNumber() : (v as number);
}
