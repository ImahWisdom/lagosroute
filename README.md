# LagosRoute

A delivery-network console for a Lagos courier operation — dispatchers can explore the hub
network, find alternate routes between hubs while dodging traffic, and get rider
recommendations based on who actually has a track record near a given hub. Built on
**CognoDB** (openCypher over Bolt) as the graph data layer.

> Take-home submission for the Wexa AI CognoDB assignment.

## Why a graph database?

A delivery network is fundamentally a graph: hubs connected by roads, riders stationed at
hubs, deliveries linking riders to customers who sit in zones served by hubs. The questions
a dispatcher actually asks are graph-native:

- **"What are my alternate routes between two hubs, and which ones avoid the go-slow?"**
  This is a variable-length path search with per-edge filtering. In Postgres this means a
  recursive CTE that self-joins a `hub_links` table N times, re-deriving path shape and
  aggregates by hand, and it gets uglier the more hops you allow. In Cypher it's a single
  pattern: `(start)-[:CONNECTS_TO*1..5]-(end)`.
- **"Which riders are well-connected to this part of the city, even if they aren't
  stationed here?"** This walks outward from a hub (0-2 hops on the road network), into
  the zones those nearby hubs serve, to customers in those zones, to that rider's
  completed-delivery history — a six-hop pattern with aggregation on top. In a relational
  schema that's the recursive CTE *again*, unioned with four more joins, then grouped. In
  Cypher it's one readable `MATCH`.
- **"Which zones can this hub realistically reach within N hops?"** Same story — the graph
  makes "how far can I get" a first-class query instead of a stored-procedure problem.

None of this is impossible in SQL — it's just the wrong tool for questions that are about
*reachability and connection strength* rather than row lookups. The graph model lets the
schema mirror the mental model a dispatcher already has of the city.

## Data model

```
(:Hub {id, name, lat, lng})
      │
      ├──[:CONNECTS_TO {distance_km, avg_minutes, congestion}]──▶ (:Hub)     road network (bidirectional)
      │
      └──[:SERVES]──▶ (:Zone {id, name})
                            ▲
                            │
                     [:LOCATED_IN]
                            │
                      (:Customer {id, name, phone})
                            ▲
                            │
                     [:FOR_CUSTOMER]
                            │
                     (:Delivery {id, status, createdAt, weightKg, feeNaira})
                            │
                     [:HANDLED_BY]──▶ (:Rider {id, name, phone, rating})
                            │
                     [:ORIGIN_HUB]──▶ (:Hub)

(:Rider)──[:STATIONED_AT]──▶ (:Hub)
```

**Nodes:** `Hub`, `Zone`, `Rider`, `Customer`, `Delivery`
**Relationships:** `CONNECTS_TO` (Hub↔Hub, the road network), `SERVES` (Hub→Zone),
`STATIONED_AT` (Rider→Hub), `LOCATED_IN` (Customer→Zone), `HANDLED_BY` (Delivery→Rider),
`FOR_CUSTOMER` (Delivery→Customer), `ORIGIN_HUB` (Delivery→Hub)

Seed data: 11 Lagos hubs (Mile 2, Apapa, Oshodi, Ikeja, Yaba, Surulere, Gbagada, Victoria
Island, Ikoyi, Lekki, Ajah), 13 road links with realistic distance/time/congestion values,
13 zones, 20 riders, 30 customers, 70 deliveries.

## The three main queries

**1. Multi-hop route finder** (`backend/src/services/routeService.ts`) — variable-length
traversal (1-5 hops) between two hubs, optionally filtering out any leg flagged
`congestion: 'high'`, ranked by total distance:

```cypher
MATCH path = (start:Hub {id: $fromId})-[:CONNECTS_TO*1..5]-(end:Hub {id: $toId})
WHERE ($avoidCongested = false OR ALL(rel IN relationships(path) WHERE rel.congestion <> 'high'))
WITH path,
     reduce(d = 0.0, rel IN relationships(path) | d + rel.distance_km) AS totalDistance,
     reduce(t = 0, rel IN relationships(path) | t + rel.avg_minutes) AS totalMinutes
RETURN [n IN nodes(path) | {id: n.id, name: n.name}] AS hubs,
       [rel IN relationships(path) | {distanceKm: rel.distance_km, avgMinutes: rel.avg_minutes, congestion: rel.congestion}] AS legs,
       totalDistance, totalMinutes
ORDER BY totalDistance ASC
LIMIT 3
```

**2. Rider recommendation** (`backend/src/services/riderService.ts`) — the query a
relational schema would find genuinely awkward: walk 0-2 hops out from a hub across the
road network, into the zones those nearby hubs serve, to customers in those zones, to the
riders who've completed deliveries for them:

```cypher
MATCH (targetHub:Hub {id: $hubId})-[:CONNECTS_TO*0..2]-(nearbyHub:Hub)-[:SERVES]->(zone:Zone)
MATCH (zone)<-[:LOCATED_IN]-(customer:Customer)<-[:FOR_CUSTOMER]-(delivery:Delivery {status: 'completed'})-[:HANDLED_BY]->(rider:Rider)
OPTIONAL MATCH (rider)-[:STATIONED_AT]->(currentHub:Hub)
RETURN rider.id AS id, rider.name AS name, rider.rating AS rating,
       count(DISTINCT delivery) AS completedNearby,
       collect(DISTINCT zone.name)[0..5] AS zonesCovered,
       head(collect(DISTINCT currentHub.name)) AS currentHub
ORDER BY completedNearby DESC, rating DESC
LIMIT 5
```

**3. Zone reachability** (`backend/src/services/zoneService.ts`) — every zone reachable
from a hub within N hops, with the minimum hop count to get there:

```cypher
MATCH (start:Hub {id: $hubId})
MATCH path = (start)-[:CONNECTS_TO*1..4]-(reachable:Hub)-[:SERVES]->(z:Zone)
WITH z, min(length(path)) AS hopCount
RETURN z.id AS zoneId, z.name AS zoneName, hopCount
ORDER BY hopCount ASC, zoneName ASC
```

All three run through the official `neo4j-driver`, fully parameterized (`$fromId`,
`$hubId`, etc. — never string-concatenated). The one exception is the hop-count *bound*
(`*1..5`) — Cypher doesn't support parameters inside a variable-length range, so that bound
is a server-validated, clamped integer, not raw user input.

## Project structure

```
lagosroute/
├── backend/
│   ├── src/
│   │   ├── config/db.ts          # CognoDB driver, connection verification
│   │   ├── services/             # one file per query domain
│   │   ├── routes/api.ts         # Express routes
│   │   └── server.ts             # app entry, health check, error handling
│   ├── seed/seed.ts               # loads the sample Lagos dataset
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── components/            # NetworkMap, RouteFinder, RiderFinder, ZoneReach, StatusBanner
    │   ├── lib/api.ts              # typed API client
    │   └── App.tsx
    └── .env.example
```

## Running it locally

### 1. Create your CognoDB instance

1. Sign up at [console.cognodb.com/signup](https://console.cognodb.com/signup) (free tier,
   no card required).
2. Create a free **c0** instance, pick a region, wait ~1 minute for provisioning.
3. Copy the connection URI (`bolt+s://<instance-id>.databases.cognodb.cloud`) and the
   generated password for user `cognodb` — the password is shown once, so save it now.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
# edit .env: paste in COGNODB_URI and COGNODB_PASSWORD from step 1
npm run seed     # loads hubs, zones, riders, customers, deliveries
npm run dev      # starts the API on http://localhost:4000
```

Visit `http://localhost:4000/api/health` — it should report `"database": "connected"`. If
CognoDB is unreachable, every `/api/*` route returns a `503` with a clear message instead
of hanging or crashing.

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # defaults to http://localhost:4000, adjust if needed
npm run dev             # starts on http://localhost:5173
```

Open `http://localhost:5173`. You should see the network map, with tabs on the right for
Routes, Riders, and Zone reach.

## Deploying

- **Backend** → Render (or Railway/Fly.io): new Web Service from this repo's `backend/`
  folder, build command `npm install && npm run build`, start command `npm start`, and set
  `COGNODB_URI`, `COGNODB_USER`, `COGNODB_PASSWORD`, `CORS_ORIGIN` as environment variables.
- **Frontend** → Vercel or Netlify: root `frontend/`, build command `npm run build`, output
  directory `dist`, with `VITE_API_URL` set to your deployed backend URL.

## Error handling

- The backend verifies CognoDB connectivity at startup and logs a clear warning (not a
  crash) if it can't connect.
- `/api/health` reports live DB status; the frontend polls it and shows a banner + retry
  button if the database is unreachable, instead of every panel silently failing.
- All routes are wrapped so thrown/rejected errors reach a central error handler, which
  distinguishes "database unreachable" (503) from other bugs (500) and never leaks a raw
  stack trace to the client.

## Screenshots

*(add screenshots of the network map, route finder, and rider recommendations here before
submitting)*
