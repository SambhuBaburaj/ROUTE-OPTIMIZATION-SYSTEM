# Scalability Strategy — Part 5

This document explains how the **Logistics Route Optimization System** handles growing traffic, larger hub networks, and **1M+ delivery routes**.

---

## High-Level Production Architecture

```mermaid
flowchart LR
  Clients["Clients (Web / Mobile / IoT)"] --> LB["Load Balancer / API Gateway"]
  LB --> API1["Node API Instance 1"]
  LB --> API2["Node API Instance 2"]
  API1 --> Redis[("Redis Cache + Pub/Sub")]
  API2 --> Redis
  API1 --> MongoPrimary[("MongoDB Primary")]
  API2 --> MongoReplica[("MongoDB Read Replicas")]
  API1 --> Queue["BullMQ / RabbitMQ"]
  Queue --> Worker1["Recalculation Worker 1"]
  Queue --> Worker2["Recalculation Worker 2"]
  Worker1 --> MongoPrimary
  Worker2 --> MongoPrimary
  Worker1 --> Redis
  Worker2 --> Redis
```

---

## 1. MongoDB Indexing Strategy

Every hot query path is covered by a targeted index in `src/models/`:

| Collection | Index | Purpose |
| :--- | :--- | :--- |
| `users` | `{ email: 1 }` (unique) | Fast login lookups |
| `users` | `{ role: 1, isActive: 1 }` | RBAC / admin filtering |
| `hubs` | `{ code: 1 }` (unique) | Fast hub lookup by code |
| `hubs` | `{ city: 1, isActive: 1 }` | Regional hub filtering |
| `hubs` | `{ location: "2dsphere" }` (sparse) | Geospatial / nearest-hub queries & A* heuristics |
| `routes` | `{ sourceHub: 1, destinationHub: 1 }` (unique) | Prevents duplicate directed edges; instant pair lookup |
| `routes` | `{ sourceHub: 1, blocked: 1, isActive: 1 }` | Fast adjacency list filtering |
| `routes` | `{ blocked: 1, isActive: 1, effectiveTravelTime: 1 }` | Index-supported Top-K fastest route analytics |
| `routes` | `{ blocked: 1, isActive: 1, effectiveCost: 1 }` | Cost-ordered analytics queries |
| `deliveries` | `{ trackingId: 1 }` (unique) | Direct parcel lookup |
| `deliveries` | `{ status: 1, assignedRouteIds: 1 }` (multikey) | **Reverse lookup**: finds only pending deliveries affected by changed routes without scanning all deliveries |
| `deliveries` | `{ sourceHub: 1, destinationHub: 1 }` | Corridor queries |
| `deliveries` | `{ priority: 1, status: 1, createdAt: -1 }` | Dispatch dashboard sorting |

**Additional read optimizations used:**
- `.lean()` on read queries to skip Mongoose hydration overhead.
- `bulkWrite({ ordered: false })` for batch traffic updates and batch delivery reroutes.
- Soft deletes (`isActive: false`) to preserve delivery history integrity.

---

## 2. Redis Caching Strategy

This project defines a storage-agnostic `CacheClient` interface in `src/interfaces/cache.interface.ts`. Out of the box (with `REDIS_ENABLED=false`), `src/utils/cache.ts` uses an **in-memory TTL cache** so no external Redis server is needed locally.

In a multi-instance production deployment, swap `cache` to an `ioredis` adapter with zero changes to services:

| Cache Key | TTL | Invalidated When |
| :--- | :--- | :--- |
| `routes:graph:active` | 60s | Route created, blocked/unblocked, deleted, or traffic updated |
| `optimize:<src>:<dst>` | 30s | Any route/traffic mutation |
| `analytics:top-routes:<k>` | 30s | Any route/traffic mutation |
| `analytics:cycles:<minLen>` | 60s | Any route/traffic mutation |

**Production hardening:**
- **Cache-aside pattern** for reads; targeted invalidation via Redis key versioning or `SCAN` + `UNLINK` (never `KEYS *`).
- **Stampede protection:** single-flight locking (`SET lock:<key> 1 NX PX 3000`) when a hot key expires under high concurrency.
- **Socket.IO scaling:** enable `@socket.io/redis-adapter` so room broadcasts (`delivery:<id>`, `traffic`) fan out across all API instances.

---

## 3. Pagination & Batching

- **Bounded pagination** (`src/repositories/pagination.util.ts`): enforces `limit <= 100`, allowlists sortable columns, and runs `find()` + `countDocuments()` in parallel.
- **Cursor-based pagination for 1M+ rows:** switch deep offset pagination (`skip`) to range queries (`{ _id: { $gt: lastId } }`) to maintain constant `O(log n)` latency.
- **Batch writes:** `POST /traffic/update` accepts up to 500 route updates per call and executes a single `bulkWrite`. Delivery recalculation persists reroutes in a single `bulkWrite`.

---

## 4. Queue Systems (BullMQ / RabbitMQ)

Traffic updates should **never** block HTTP requests while recomputing thousands of pending deliveries.

- **Current local mode:** `src/queues/recalculation.queue.ts` provides a functional **in-process FIFO async queue** with concurrency control (`concurrency: 1` to avoid conflicting bulk writes), automatic retries, stats, and graceful `drain()`.
- **Production swap:**
  - **BullMQ (Redis-backed):** best fit for Node.js/TypeScript ecosystems — built-in delayed jobs, exponential backoff retries, rate limiting, priority queues (recalculate `URGENT` deliveries first!), and dead-letter queues.
  - **RabbitMQ:** best fit if polyglot microservices (Python/Go routing engines) consume traffic events via topic exchanges (`traffic.region.*`, `route.blocked.*`).
- **Idempotency:** each recalculation job carries `routeIds` + `reason`, and worker updates overwrite derived routing fields safely so retries never corrupt state.

---

## 5. Optimizing for 1M+ Routes

Reloading 1M+ route documents from MongoDB on every request will exhaust memory and saturate database I/O. To scale to that size:

1. **Persistent In-Memory Graph Workers (Incremental Updates):**
   - Load the active graph once per routing worker (using compact typed arrays / CSR — Compressed Sparse Row — where 1M edges consume only tens of MB).
   - Apply traffic updates **incrementally** (`edge.effectiveCost = ...`) via Pub/Sub instead of rebuilding the graph from scratch.
2. **Faster Shortest-Path Algorithms:**
   - **A\* Search:** use Hub GeoJSON coordinates (`lat/lng`) with Haversine distance as an admissible heuristic to dramatically shrink the search frontier.
   - **Bidirectional Dijkstra:** search forward from `source` and backward from `destination` simultaneously.
   - **Contraction Hierarchies / MLD (Multi-Level Dijkstra):** preprocess road hierarchy for sub-millisecond queries on continental graphs.
3. **Graph Partitioning / Regional Sharding:**
   - Partition hubs into geographic clusters (e.g., North / West / South / East zones) connected by highway border nodes. Most regional deliveries stay inside one shard.
4. **Targeted Reverse-Index Recalculation:**
   - Already implemented via the `{ status: 1, assignedRouteIds: 1 }` multikey index so a traffic jam on one route only recalculates deliveries traversing that route (plus `UNROUTABLE` retries).
5. **Streaming Top-K Analytics:**
   - `findTopKFastestRoutes()` already uses a **bounded Max-Heap of size `K`**, taking `O(E log K)` time and `O(K)` memory instead of sorting all `E` edges (`O(E log E)`).
   - At 1M+ routes, pair this with MongoDB's `{ blocked: 1, isActive: 1, effectiveTravelTime: 1 }` index (`limit(5)`) or maintain a Redis Sorted Set (`ZADD routes:fastest <time> <routeId>`).
6. **Horizontal Scaling & Read Replicas:**
   - Route heavy analytics and `GET /optimize` reads to MongoDB read replicas (`readPreference: secondaryPreferred`) while keeping writes on primary.
   - Use iterative DFS (already implemented in `src/algorithms/cycleDetection.ts`) to prevent call-stack overflows on deep graphs.
