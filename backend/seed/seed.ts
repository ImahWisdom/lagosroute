import "dotenv/config";
import { getDriver, closeDriver } from "../src/config/db";

/* ---------------------------------------------------------------------------
 * LagosRoute seed data
 * A small, realistic delivery network across Lagos mainland/island hubs.
 * All writes use UNWIND + parameters — never string-concatenated Cypher.
 * ------------------------------------------------------------------------- */

const hubs = [
  { id: "hub_mile2", name: "Mile 2", lat: 6.4551, lng: 3.3273 },
  { id: "hub_apapa", name: "Apapa", lat: 6.4432, lng: 3.3591 },
  { id: "hub_oshodi", name: "Oshodi", lat: 6.5556, lng: 3.3446 },
  { id: "hub_ikeja", name: "Ikeja", lat: 6.6018, lng: 3.3515 },
  { id: "hub_yaba", name: "Yaba", lat: 6.5158, lng: 3.3707 },
  { id: "hub_surulere", name: "Surulere", lat: 6.5059, lng: 3.3491 },
  { id: "hub_gbagada", name: "Gbagada", lat: 6.5528, lng: 3.3872 },
  { id: "hub_vi", name: "Victoria Island", lat: 6.4281, lng: 3.4219 },
  { id: "hub_ikoyi", name: "Ikoyi", lat: 6.4531, lng: 3.4344 },
  { id: "hub_lekki", name: "Lekki Phase 1", lat: 6.4415, lng: 3.4732 },
  { id: "hub_ajah", name: "Ajah", lat: 6.4698, lng: 3.5852 },
];

// Undirected road-network edges. Loaded as two directed CONNECTS_TO relationships
// so traversals can walk either way. congestion: low | medium | high
const hubLinks = [
  { from: "hub_mile2", to: "hub_apapa", distance_km: 8, avg_minutes: 25, congestion: "high" },
  { from: "hub_mile2", to: "hub_oshodi", distance_km: 10, avg_minutes: 30, congestion: "medium" },
  { from: "hub_oshodi", to: "hub_ikeja", distance_km: 6, avg_minutes: 20, congestion: "medium" },
  { from: "hub_oshodi", to: "hub_yaba", distance_km: 9, avg_minutes: 28, congestion: "high" },
  { from: "hub_yaba", to: "hub_surulere", distance_km: 5, avg_minutes: 15, congestion: "low" },
  { from: "hub_yaba", to: "hub_gbagada", distance_km: 7, avg_minutes: 20, congestion: "medium" },
  { from: "hub_ikeja", to: "hub_gbagada", distance_km: 11, avg_minutes: 32, congestion: "medium" },
  { from: "hub_gbagada", to: "hub_vi", distance_km: 12, avg_minutes: 35, congestion: "medium" },
  { from: "hub_surulere", to: "hub_vi", distance_km: 10, avg_minutes: 30, congestion: "high" },
  { from: "hub_vi", to: "hub_ikoyi", distance_km: 4, avg_minutes: 12, congestion: "low" },
  { from: "hub_vi", to: "hub_lekki", distance_km: 8, avg_minutes: 25, congestion: "medium" },
  { from: "hub_ikoyi", to: "hub_lekki", distance_km: 6, avg_minutes: 18, congestion: "low" },
  { from: "hub_lekki", to: "hub_ajah", distance_km: 15, avg_minutes: 40, congestion: "low" },
];

const zones = [
  { id: "zone_apapa_wharf", name: "Apapa Wharf", hubId: "hub_apapa" },
  { id: "zone_mile2_central", name: "Mile 2 Central", hubId: "hub_mile2" },
  { id: "zone_oshodi_market", name: "Oshodi Market", hubId: "hub_oshodi" },
  { id: "zone_ikeja_gra", name: "Ikeja GRA", hubId: "hub_ikeja" },
  { id: "zone_ikeja_ojodu", name: "Ojodu Berger", hubId: "hub_ikeja" },
  { id: "zone_yaba_tech", name: "Yaba Tech Corridor", hubId: "hub_yaba" },
  { id: "zone_surulere_adeniran", name: "Adeniran Ogunsanya", hubId: "hub_surulere" },
  { id: "zone_gbagada_phase1", name: "Gbagada Phase 1", hubId: "hub_gbagada" },
  { id: "zone_vi_business", name: "VI Business District", hubId: "hub_vi" },
  { id: "zone_ikoyi_old", name: "Old Ikoyi", hubId: "hub_ikoyi" },
  { id: "zone_lekki_phase1", name: "Lekki Phase 1 Estate", hubId: "hub_lekki" },
  { id: "zone_lekki_phase2", name: "Lekki Phase 2", hubId: "hub_lekki" },
  { id: "zone_ajah_sangotedo", name: "Sangotedo", hubId: "hub_ajah" },
];

const riderNames = [
  "Chidi Okafor", "Bimbo Adeyemi", "Tunde Bakare", "Ngozi Eze", "Femi Alabi",
  "Aisha Mohammed", "Emeka Nwosu", "Kemi Ojo", "Yusuf Bello", "Chiamaka Obi",
  "Segun Adekunle", "Ifeoma Nnamdi", "Ibrahim Suleiman", "Funke Ayodele", "Chukwuemeka Uche",
  "Grace Osagie", "Damilare Fashola", "Uche Chukwu", "Sade Balogun", "Nkechi Anyanwu",
];

const riders = riderNames.map((name, i) => ({
  id: `rider_${i + 1}`,
  name,
  phone: `080${(10000000 + i * 137).toString().slice(0, 8)}`,
  rating: Number((3.6 + ((i * 0.19) % 1.4)).toFixed(1)),
  hubId: hubs[i % hubs.length].id,
}));

const customerFirstNames = [
  "Ada", "Bola", "Chinedu", "Dayo", "Efe", "Gift", "Halima", "Ike", "Joke", "Kunle",
  "Lola", "Musa", "Nneka", "Ola", "Pere", "Rasheed", "Simi", "Tayo", "Uzo", "Vera",
  "Wale", "Zainab", "Amaka", "Biodun", "Chika", "Debo", "Ejiro", "Fatima", "Gbenga", "Halima",
];

const customers = customerFirstNames.map((first, i) => ({
  id: `cust_${i + 1}`,
  name: `${first} ${["Okonkwo", "Adebayo", "Eze", "Yusuf", "Balogun"][i % 5]}`,
  phone: `081${(20000000 + i * 211).toString().slice(0, 8)}`,
  zoneId: zones[i % zones.length].id,
}));

const deliveryStatuses = ["completed", "completed", "completed", "pending", "cancelled"];

const deliveries: {
  id: string;
  status: string;
  createdAt: string;
  weightKg: number;
  feeNaira: number;
  riderId: string;
  customerId: string;
  originHubId: string;
}[] = [];

let deliveryCounter = 1;
for (let i = 0; i < 70; i++) {
  const rider = riders[i % riders.length];
  const customer = customers[(i * 7) % customers.length];
  deliveries.push({
    id: `delivery_${deliveryCounter++}`,
    status: deliveryStatuses[i % deliveryStatuses.length],
    createdAt: new Date(2026, 5, 1 + (i % 28)).toISOString().slice(0, 10),
    weightKg: Number((1 + ((i * 0.6) % 9)).toFixed(1)),
    feeNaira: 800 + (i % 12) * 150,
    riderId: rider.id,
    customerId: customer.id,
    originHubId: rider.hubId,
  });
}

async function seed() {
  const driver = getDriver();
  const session = driver.session();

  try {
    console.log("Clearing existing graph...");
    await session.executeWrite((tx) => tx.run("MATCH (n) DETACH DELETE n"));

    console.log("Creating constraints...");
    await session.executeWrite((tx) =>
      tx.run("CREATE CONSTRAINT hub_id IF NOT EXISTS FOR (h:Hub) REQUIRE h.id IS UNIQUE")
    );
    await session.executeWrite((tx) =>
      tx.run("CREATE CONSTRAINT zone_id IF NOT EXISTS FOR (z:Zone) REQUIRE z.id IS UNIQUE")
    );
    await session.executeWrite((tx) =>
      tx.run("CREATE CONSTRAINT rider_id IF NOT EXISTS FOR (r:Rider) REQUIRE r.id IS UNIQUE")
    );
    await session.executeWrite((tx) =>
      tx.run("CREATE CONSTRAINT customer_id IF NOT EXISTS FOR (c:Customer) REQUIRE c.id IS UNIQUE")
    );
    await session.executeWrite((tx) =>
      tx.run("CREATE CONSTRAINT delivery_id IF NOT EXISTS FOR (d:Delivery) REQUIRE d.id IS UNIQUE")
    );

    console.log(`Loading ${hubs.length} hubs...`);
    await session.executeWrite((tx) =>
      tx.run(
        `UNWIND $rows AS row
         MERGE (h:Hub {id: row.id})
         SET h.name = row.name, h.lat = row.lat, h.lng = row.lng`,
        { rows: hubs }
      )
    );

    console.log(`Loading ${hubLinks.length} road-network links (bidirectional)...`);
    await session.executeWrite((tx) =>
      tx.run(
        `UNWIND $rows AS row
         MATCH (a:Hub {id: row.from}), (b:Hub {id: row.to})
         MERGE (a)-[r1:CONNECTS_TO]->(b)
         SET r1.distance_km = row.distance_km, r1.avg_minutes = row.avg_minutes, r1.congestion = row.congestion
         MERGE (b)-[r2:CONNECTS_TO]->(a)
         SET r2.distance_km = row.distance_km, r2.avg_minutes = row.avg_minutes, r2.congestion = row.congestion`,
        { rows: hubLinks }
      )
    );

    console.log(`Loading ${zones.length} zones...`);
    await session.executeWrite((tx) =>
      tx.run(
        `UNWIND $rows AS row
         MATCH (h:Hub {id: row.hubId})
         MERGE (z:Zone {id: row.id})
         SET z.name = row.name
         MERGE (h)-[:SERVES]->(z)`,
        { rows: zones }
      )
    );

    console.log(`Loading ${riders.length} riders...`);
    await session.executeWrite((tx) =>
      tx.run(
        `UNWIND $rows AS row
         MATCH (h:Hub {id: row.hubId})
         MERGE (r:Rider {id: row.id})
         SET r.name = row.name, r.phone = row.phone, r.rating = row.rating
         MERGE (r)-[:STATIONED_AT]->(h)`,
        { rows: riders }
      )
    );

    console.log(`Loading ${customers.length} customers...`);
    await session.executeWrite((tx) =>
      tx.run(
        `UNWIND $rows AS row
         MATCH (z:Zone {id: row.zoneId})
         MERGE (c:Customer {id: row.id})
         SET c.name = row.name, c.phone = row.phone
         MERGE (c)-[:LOCATED_IN]->(z)`,
        { rows: customers }
      )
    );

    console.log(`Loading ${deliveries.length} deliveries...`);
    await session.executeWrite((tx) =>
      tx.run(
        `UNWIND $rows AS row
         MATCH (r:Rider {id: row.riderId})
         MATCH (c:Customer {id: row.customerId})
         MATCH (h:Hub {id: row.originHubId})
         MERGE (d:Delivery {id: row.id})
         SET d.status = row.status, d.createdAt = row.createdAt,
             d.weightKg = row.weightKg, d.feeNaira = row.feeNaira
         MERGE (d)-[:HANDLED_BY]->(r)
         MERGE (d)-[:FOR_CUSTOMER]->(c)
         MERGE (d)-[:ORIGIN_HUB]->(h)`,
        { rows: deliveries }
      )
    );

    console.log("✅ Seed complete.");
  } finally {
    await session.close();
    await closeDriver();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
