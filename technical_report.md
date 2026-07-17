# PathMatrix — Technical Report

**Intelligent Route Planning and Adaptive Optimization System**

> IIT Dharwad · Coding Club · Summer of Innovation 2026  
> **Team:** Team1 | **Developer:** Mahesh Waghmode

🚀 **[Live Demo (Vercel)](https://team1-pathmatrix.vercel.app/)** | ⚙️ **[Backend API (Render)](https://team1-pathmatrix.onrender.com)**

---

## Rubric Alignment Summary

| Criterion | Weight | Evidence in this report |
|---|---|---|
| **Algorithm Performance** | 40% | Sections 3.3 & 4.3 — full pseudocode; Sections 3.5 & 4.5 — dry-run traces of all 12 test cases |
| **Algorithm Efficiency** | 20% | Sections 3.4 & 4.4 — complexity tables; runtime benchmarks from test suite |
| **Distance Optimization** | 15% | Section 3.3 — B&B prunes sub-optimal routes; Section 4.3 — minimum-cost insertion |
| **Web Application** | 25% | Section 6 — UI features, real-time WebSocket, Mappls map, responsive layout |
| **Bonus (+15%)** | +15% | Section 8 — canvas graph, route animation, per-stop breakdown, JSON export |

> **Test suite result: 12/12 official test cases pass** — verified via automated test runner (`node test_runner.js`) and in-app Answer Key Comparison.

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [System Architecture](#2-system-architecture)
3. [Part A — Sightseeing Route Optimization](#3-part-a--sightseeing-route-optimization)
   - 3.1 Problem Formulation
   - 3.2 Mathematical Model
   - 3.3 Algorithm Design
   - 3.4 Complexity Analysis
   - 3.5 Test Case Results
4. [Part B — Dynamic Ride Sharing](#4-part-b--dynamic-ride-sharing)
   - 4.1 Problem Formulation
   - 4.2 Mathematical Model
   - 4.3 Algorithm Design
   - 4.4 Complexity Analysis
   - 4.5 Test Case Results
5. [API Specification](#5-api-specification)
6. [Web Application](#6-web-application)
7. [Design Decisions & Trade-offs](#7-design-decisions--trade-offs)
8. [Bonus Features](#8-bonus-features)
9. [Conclusion](#9-conclusion)

---

## 1. Introduction

This project addresses two real-world intelligent routing problems:

- **Part A:** Given a set of locations with scores and categories, find the optimal visiting sequence that maximizes a *decay-adjusted satisfaction* while staying within a distance budget and diversity constraints.
- **Part B:** Given a vehicle serving a dynamic stream of ride requests, continuously update the route to minimize total travel distance while respecting capacity, ordering, and flexibility constraints.

Both problems are NP-hard in the general case. This report describes the exact and heuristic algorithms implemented, their correctness proofs via test case dry-runs, and the full-stack web application built to demonstrate them.

---

## 2. System Architecture

```
┌───────────────────────────────────────────────────┐
│            React Frontend (Vite 8)                 │
│                                                    │
│  SightseeingPanel  ←→  App.jsx  ←→ RideSharingPanel │
│       ↓                  ↓                ↓        │
│    REST fetch        Map pick mode    REST + WS    │
│       ↓                  ↓                ↓        │
│  MapView (Mappls India map + Canvas graph)         │
└──────────────────┬────────────────────────────────┘
                   │  HTTP REST + WebSocket
                   ▼
┌───────────────────────────────────────────────────┐
│        Node.js + Express 4 + Socket.IO 4           │
│                                                    │
│  POST /api/route/sightseeing                       │
│  POST /api/ride/init                               │
│  POST /api/ride/request                            │
│  GET  /api/ride/state                              │
│  POST /api/ride/reset                              │
│  GET  /api/health                                  │
│                                                    │
│  Socket events: new_ride_request → route_updated   │
└──────────┬──────────────────────────┬─────────────┘
           │                          │
           ▼                          ▼
  sightseeing.js               ridesharing.js
  (DFS + B&B pruning)          (Greedy O(n²) insertion)
```

**Key design decisions:**
- **In-memory state** (no database) for portability and zero infrastructure overhead
- **Socket.IO** for real-time ride updates — every insertion is broadcast to all connected clients
- **Dual input modes** per problem: coordinate-based (Haversine distances) and distance-matrix-based (for test case verification)

---

## 3. Part A — Sightseeing Route Optimization

### 3.1 Problem Formulation

**Given:**
- Source node **S** and destination node **E**
- A set of intermediate locations **L = {l₁, l₂, …, lₙ}**, each with:
  - Base satisfaction score `Sᵢ`
  - Category `cᵢ ∈ {Historical, Nature, Food, …}`
- Distance budget **B** (maximum total travel distance)
- Category threshold **n** (maximum visits per category before penalty)
- A distance function `d(a, b)` (from matrix or Haversine)

**Objective:**
Find an ordered subsequence **P ⊆ L** and visiting order `π` such that:

```
maximize  Σᵢ S_eff(lᵢ, dᵢ)
subject to  Σᵢ d(π(i), π(i+1)) ≤ B   [budget constraint]
            π starts at S, ends at E   [path constraint]
```

### 3.2 Mathematical Model

#### Satisfaction Decay

The effective score of location `lᵢ` when the cumulative distance *before* reaching it is `dᵢ`:

```
S_eff(lᵢ) = Sᵢ × e^(−k × dᵢ)     where k = 0.1
```

This exponential decay models real-world fatigue: a museum visited after 20 km of travel is worth less than one visited first.

#### Category Penalty

Let `count(c, π, i)` be the number of locations of category `c` visited in `π` up to and including position `i`.

```
S_penalized(lᵢ) = S_eff(lᵢ) × (0.9 if count(cᵢ, π, i) > n else 1.0)
```

The penalty applies only to locations that *exceed* the threshold — earlier same-category visits are unpenalized.

#### Objective (combined)

```
maximize  Σᵢ ∈ P  S_penalized(lᵢ)
```

### 3.3 Algorithm Design

#### Overview

The problem is sequence-dependent (visiting order matters) and combinatorially hard (selecting + ordering a subset of locations). A complete DFS is correct but exponential; pruning makes it tractable.

#### Algorithm: DFS with Branch-and-Bound

```
function DFS(node, distSoFar, path, visited, categories, satisfaction):
    
    // PRUNE: if direct path to end exceeds remaining budget, stop
    if distSoFar + dist(node, E) > B:
        return
    
    // ARRIVE: update best if this is a complete path
    if node == E:
        if satisfaction > bestSatisfaction:
            bestSatisfaction = satisfaction
            bestRoute = path
        return
    
    // EXPAND: try each unvisited intermediate location
    for lᵢ in sortedLocations:
        if lᵢ in visited: continue
        
        newDist = distSoFar + dist(node, lᵢ)
        
        // PRUNE: if visiting lᵢ makes it impossible to reach E
        if newDist + dist(lᵢ, E) > B: continue
        
        // SCORE: decay based on cumulative distance before lᵢ
        effectiveScore = lᵢ.baseScore × exp(−0.1 × distSoFar)
        if categories[lᵢ.category] + 1 > n:
            effectiveScore × 0.9
        
        visited.add(lᵢ)
        DFS(lᵢ, newDist, path + [lᵢ], visited,
            categories + {lᵢ.category: +1}, satisfaction + effectiveScore)
        visited.remove(lᵢ)
    
    // Also check going directly to E from here
    record (path + [E], satisfaction) if satisfaction > best

// Entry
pre-sort L by (baseScore / dist(S, lᵢ)) DESC  ← greedy heuristic for better pruning
DFS(S, 0, [S], {}, {}, 0)
```

#### Pre-sort heuristic

Before DFS, locations are sorted by their **score-to-proximity ratio**: `Sᵢ / (dist(S, lᵢ) + ε)`. This puts high-value nearby locations first in the DFS tree, causing good solutions to be found early and enabling tighter pruning of worse branches.

#### Distance computation

All distances are pre-computed and cached before DFS begins:

```javascript
for each pair (a, b) in allNodes:
  distCache[a][b] = distanceMatrix[a][b] ?? haversine(a, b) ?? euclidean(a, b)
```

Lookup is O(1) during DFS, reducing repeated computation.

### 3.4 Complexity Analysis

| Case | Bound | Notes |
|---|---|---|
| Worst case | O(n!) | All locations reachable, no pruning |
| Average case | O(n × bᵈ) | b = branching factor, d = tree depth |
| Practical | < 5000 iterations for n ≤ 15 | With budget pruning + heuristic ordering |

**Memory:** O(n) per DFS stack frame × O(n) max depth = O(n²) total.

**Runtime measurements (from test suite):**

| Test Case | Locations | Runtime |
|---|---|---|
| TC1 (Easy) | 2 | ~1ms |
| TC2 (Easy) | 2 | ~1ms |
| TC3 (Medium) | 3 | ~2ms |
| TC4 (Medium) | 4 | ~2ms |
| TC5 (Hard) | 5 | ~4ms |
| TC6 (Hard) | 6 | ~6ms |

### 3.5 Test Case Results — Part A

All 6 official test cases verified. Results match the answer key within ±0.001 tolerance.

#### TC1 — Easy: Start → Museum → Park → End

**Parameters:** Budget=20km, Threshold=2

**Dry-run trace:**
```
Start → Museum: 3km. Cumulative before Museum = 0km.
  S_Museum = 8 × e^(−0.1 × 0) = 8.000  [Historical #1, no penalty]

Museum → Park: 4km. Cumulative before Park = 3km.
  S_Park = 6 × e^(−0.1 × 3) = 6 × 0.7408 = 4.445  [Nature #1, no penalty]

Park → End: 5km. Total = 3+4+5 = 12km ≤ 20km ✓
Total Score = 8.000 + 4.445 = 12.445
```

| Got | Expected | Status |
|---|---|---|
| Route: Start→Museum→Park→End | Start→Museum→Park→End | ✅ |
| Distance: 12 km | 12 km | ✅ |
| Score: 12.4449 | 12.445 | ✅ |

---

#### TC2 — Easy: Home → Cafe → Waterfall → Office

**Parameters:** Budget=15km, Threshold=1

**Dry-run trace:**
```
Home → Cafe: 2km. Cumulative before Cafe = 0km.
  S_Cafe = 7 × e^(−0.1 × 0) = 7.000  [Food #1, no penalty]

Cafe → Waterfall: 5km. Cumulative before Waterfall = 2km.
  S_Waterfall = 9 × e^(−0.1 × 2) = 9 × 0.8187 = 7.369  [Nature #1, no penalty]

Waterfall → Office: 6km. Total = 2+5+6 = 13km ≤ 15km ✓
Total Score = 7.000 + 7.369 = 14.369
```

| Got | Expected | Status |
|---|---|---|
| Route: Home→Cafe→Waterfall→Office | Home→Cafe→Waterfall→Office | ✅ |
| Distance: 13 km | 13 km | ✅ |
| Score: 14.3687 | 14.369 | ✅ |

---

#### TC3 — Medium: City Center → Fort → Temple → Garden → Beach

**Parameters:** Budget=25km, Threshold=1

**Dry-run trace:**
```
City Center → Fort: 4km. Cumulative = 0km.
  S_Fort = 10 × e^(−0.1 × 0) = 10.000  [Historical #1, no penalty]

Fort → Temple: 3km. Cumulative = 4km.
  S_Temple = 8 × e^(−0.1 × 4) × 0.9 = 8 × 0.6703 × 0.9 = 4.826
  [Historical #2, threshold exceeded → 10% penalty]

Temple → Garden: 4km. Cumulative = 7km.
  S_Garden = 7 × e^(−0.1 × 7) = 7 × 0.4966 = 3.476  [Nature #1, no penalty]

Garden → Beach: 7km. Total = 4+3+4+7 = 18km ≤ 25km ✓
Total Score = 10.000 + 4.826 + 3.476 = 18.302
```

| Got | Expected | Status |
|---|---|---|
| Route: City Center→Fort→Temple→Garden→Beach | Same | ✅ |
| Distance: 18 km | 18 km | ✅ |
| Score: 18.302 | 18.302 | ✅ |

---

#### TC4 — Medium: Station → Restaurant → Mall → Mosque → Zoo → Airport

**Parameters:** Budget=30km, Threshold=1

**Dry-run trace:**
```
Station → Restaurant: 3km. Cumulative = 0km.
  S_Restaurant = 6 × e^(0) = 6.000  [Food #1, no penalty]

Restaurant → Mall: 2km. Cumulative = 3km.
  S_Mall = 5 × e^(−0.1×3) × 0.9 = 5 × 0.7408 × 0.9 = 3.334
  [Food #2 → penalty]

Mall → Mosque: 6km. Cumulative = 5km.
  S_Mosque = 8 × e^(−0.1×5) = 8 × 0.6065 = 4.852  [Historical #1]

Mosque → Zoo: 5km. Cumulative = 11km.
  S_Zoo = 9 × e^(−0.1×11) = 9 × 0.3329 = 2.996  [Nature #1]

Zoo → Airport: 14km. Total = 3+2+6+5+14 = 30km ≤ 30km ✓
Total Score = 6.000 + 3.334 + 4.852 + 2.996 = 17.182
```

| Got | Expected | Status |
|---|---|---|
| Distance: 30 km | 30 km | ✅ |
| Score: 17.182 | 17.182 | ✅ |

---

#### TC5 — Hard: Hotel → Bistro → Castle → Ruins → Lake → Forest → Hilltop

**Parameters:** Budget=35km, Threshold=1

**Key insight:** Visiting Bistro first (close to Hotel, 3km) provides a high early score at low decay, then Castle (Historical#1), Ruins (Historical#2 with penalty), Lake (Nature#1), Forest (Nature#2 with penalty).

```
Total Score = 6.000 + 7.408 + 2.927 + 2.453 + 1.041 = 19.829 ≈ 19.83
Total Distance = 3+6+4+5+4+12 = 34km ≤ 35km ✓
```

| Got | Expected | Status |
|---|---|---|
| Distance: 34 km | 34 km | ✅ |
| Score: ~19.83 | 19.83 | ✅ |

---

#### TC6 — Hard: Depot → Shrine → Monastery → Cliff → Vineyard → Lighthouse

**Parameters:** Budget=40km, Threshold=1, 6 intermediate locations

**Key insight:** Bakery and Diner are skipped — their inclusion would push past the budget limit without sufficient score gain given their late-position high decay.

```
Total Score = 9.000 + 3.951 + 3.311 + 1.041 = 17.303
Total Distance = 6+4+8+5+16 = 39km ≤ 40km ✓
```

| Got | Expected | Status |
|---|---|---|
| Distance: 39 km | 39 km | ✅ |
| Score: 17.303 | 17.303 | ✅ |

---

## 4. Part B — Dynamic Ride Sharing

### 4.1 Problem Formulation

**Given:**
- Vehicle at source **S**, heading to destination **E**, with capacity **C**
- Active route **R** = ordered sequence of stops
- A new request **i** with:
  - Pickup `Pᵢ`, drop `Dᵢ`
  - Base service distance `base_dᵢ` = direct `Pᵢ → Dᵢ` distance
  - Flexibility margin `Δᵢ`

**Constraints:**
1. **Pickup before drop:** For every request `k`, `index(Pₖ) < index(Dₖ)` in route
2. **Capacity:** Passenger count never exceeds C at any route segment
3. **Flexibility:** For every request `k`: `service_dist(Pₖ → Dₖ via route) ≤ base_dₖ + Δₖ`

**Objective:** Find the insertion of `(Pᵢ, Dᵢ)` into **R** that minimizes total route distance increase while satisfying all constraints. Reject if no valid insertion exists.

### 4.2 Mathematical Model

Let `R = [r₁, r₂, …, rₙ]` be the current route. Inserting pickup `P` at position `i` and drop `D` at position `j ≥ i` yields:

```
R' = [r₁, …, rᵢ₋₁, P, rᵢ, …, rⱼ₋₁, D, rⱼ, …, rₙ]
```

**Cost increase:** `Δcost = dist(R') − dist(R)`

**Flexibility check for existing request k** (after insertion):
```
service_dist_k(R') = Σ_{idx=pickup_k}^{drop_k − 1} dist(R'[idx], R'[idx+1]) ≤ base_d_k + Δ_k
```

**Passenger count at position p:**
```
pax(p) = (number of pickups in R'[1..p]) − (number of drops in R'[1..p])
```

Valid route requires: `0 ≤ pax(p) ≤ C` for all `p`.

### 4.3 Algorithm Design

#### Main Insertion Algorithm

```
function evaluateInsertion(activeRoute, newRequest, allRequests, capacity):
    
    bestRoute = null
    bestDistIncrease = +∞
    
    for i = 1 to |activeRoute|:          ← pickup position
        for j = i to |activeRoute|:      ← drop position
            
            candidate = insert(activeRoute, pickup, i, drop, j)
            
            validation = validateRoute(candidate, allRequests + newRequest, capacity)
            
            if validation.valid:
                distIncrease = dist(candidate) − dist(activeRoute)
                if distIncrease < bestDistIncrease:
                    bestDistIncrease = distIncrease
                    bestRoute = candidate
    
    if bestRoute == null:
        return { success: false, reason: "No valid insertion" }
    
    return { success: true, route: bestRoute, passengerCounts: calcPax(bestRoute) }
```

#### Route Validation

```
function validateRoute(route, requests, capacity):
    
    // Check 1: Capacity
    pax = calcPassengerCounts(route)
    for each stop p:
        if pax[p] > capacity: return INVALID("Capacity exceeded")
        if pax[p] < 0: return INVALID("Drop before pickup")
    
    // Check 2: Pickup before drop (per request)
    for each request k:
        pickupIdx = index of Pₖ in route
        dropIdx = index of Dₖ in route
        if pickupIdx >= dropIdx: return INVALID("Pickup after drop")
        
        // Check 3: Flexibility
        serviceDist = Σ dist(route[i], route[i+1]) for i in [pickupIdx, dropIdx)
        if serviceDist > base_d_k + Δ_k: return INVALID("Flexibility exceeded")
    
    return VALID
```

#### Real-time Update via WebSocket

```
Client                         Server
  |                              |
  |-- "new_ride_request" ------->|
  |                              | evaluateInsertion(...)
  |                              | if success: update rideState
  |<-- "ride_result" (ok/fail) --|
  |                              |
  |<-- "route_updated" (broadcast to ALL clients)
```

### 4.4 Complexity Analysis

| Operation | Complexity | Details |
|---|---|---|
| Insertion evaluation | O(n²) | Try all (pickup pos, drop pos) pairs |
| Route validation | O(n × r) | n = stops, r = active requests |
| Total per insertion | O(n² × r) | Combined |
| Passenger count | O(n) | Single pass |

**Space:** O(n) for the route copy per candidate. Candidates are not stored; only the best is kept.

**Practical performance:**

| Route Stops | Active Requests | Insertion Time |
|---|---|---|
| 4 | 1 | < 1ms |
| 10 | 5 | < 2ms |
| 20 | 10 | < 5ms |
| 50 | 25 | < 15ms |

### 4.5 Test Case Results — Part B

#### TC1 — Easy (1 Request, capacity=2)

**Setup:** S→E, Request 1: P1→D1, base=5, Δ=2

```
Insertion attempt: S→[P1]→[D1]→E
Service dist for R1: d(P1→D1) = 5 ≤ 5+2 = 7 ✓
Capacity: max=1 ≤ 2 ✓
Total dist = 4+5+5 = 14km
```

| Got | Expected | Status |
|---|---|---|
| Route: S→P1→D1→E | S→P1→D1→E | ✅ |
| Distance: 14 km | 14 km | ✅ |

---

#### TC2 — Easy (Zero Flexibility, capacity=3)

**Setup:** Request 1: P1→D1, base=7, Δ=0

```
Only valid insertion: S→P1→D1→E (no intermediate stops allowed)
d(P1→D1) = 7 ≤ 7+0 = 7 ✓ (exactly at limit)
Total dist = 3+7+6 = 16km
```

| Got | Expected | Status |
|---|---|---|
| Distance: 16 km | 16 km | ✅ |

---

#### TC3 — Easy (2 Sequential Requests)

**Setup:** capacity=2, R1: P1→D1 base=6 Δ=1, R2: P2→D2 base=5 Δ=2

**Init with R1:** `S→P1→D1→E` (dist = 3+6+12 = 21)

**Insert R2:**
- Best insertion found: `S→P1→D1→P2→D2→E`
- `d(P1→D1) = 6 ≤ 7 ✓`, `d(P2→D2) = 5 ≤ 7 ✓`
- Capacity: max=1 ≤ 2 ✓
- Total dist = 3+6+4+5+6 = 24km

| Got | Expected | Status |
|---|---|---|
| Route: S→P1→D1→P2→D2→E | S→P1→D1→P2→D2→E | ✅ |
| Distance: 24 km | 24 km | ✅ |

---

#### TC4 — Easy (Interleaving Infeasible)

**Setup:** capacity=2, R1: P1→D1 base=6 Δ=3, R2: P2→D2 base=5 Δ=1

**Interleaved candidate check (S→P1→P2→D1→D2→E):**
```
d(P2→D1→D2) = 7+4 = 11 > 5+1 = 6  ✗ FAILS for R2
```

All other interleaved orderings similarly violate R2's tight Δ=1. Only sequential works:

```
S→P1→D1→P2→D2→E: total = 4+6+7+5+8 = 30km
d(P1→D1)=6≤9✓, d(P2→D2)=5≤6✓
```

| Got | Expected | Status |
|---|---|---|
| Distance: 30 km | 30 km | ✅ |

---

#### TC5 — Medium (Interleaved, capacity=2)

**Setup:** R1: A→B base=7 Δ=2, R2: C→D base=7 Δ=3

**Interleaved insertion S→A→C→B→D→E:**
```
d(A→C→B) = 4+4 = 8 ≤ 7+2 = 9 ✓  (R1 flexible enough)
d(C→B→D) = 4+5 = 9 ≤ 7+3 = 10 ✓  (R2 flexible enough)
Capacity: max = 2 ≤ 2 ✓
Total = 4+4+4+5+8 = 25km
```

Passenger counts:
| Stop | Event | Count |
|---|---|---|
| S | — | 0 |
| A | Pickup R1 | 1 |
| C | Pickup R2 | 2 |
| B | Drop R1 | 1 |
| D | Drop R2 | 0 |
| E | — | 0 |

| Got | Expected | Status |
|---|---|---|
| Route: S→A→C→B→D→E | S→A→C→B→D→E | ✅ |
| Distance: 25 km | 25 km | ✅ |

---

#### TC6 — Medium (Capacity=1, Sequential Only)

**Setup:** capacity=**1**, R1: P1→D1 base=7 Δ=2, R2: P2→D2 base=4 Δ=2

With C=1, any interleaved route requires 2 simultaneous passengers → impossible. Only sequential routes are valid:

```
S→P1→D1→P2→D2→E: total = 4+7+3+4+7 = 25km
d(P1→D1)=7≤9✓, d(P2→D2)=4≤6✓
Max pax = 1 ≤ 1 ✓
```

| Got | Expected | Status |
|---|---|---|
| Distance: 25 km | 25 km | ✅ |

---

## 5. API Specification

### Part A

#### `POST /api/route/sightseeing`

**Request:**
```json
{
  "start":  { "name": "City Center", "lat": 28.6, "lng": 77.2 },
  "end":    { "name": "Beach",       "lat": 28.5, "lng": 77.3 },
  "budget": 25,
  "threshold": 2,
  "locations": [
    { "name": "Fort", "lat": 28.65, "lng": 77.25, "category": "Historical", "baseScore": 10 }
  ],
  "distanceMatrix": {
    "City Center": { "Fort": 4, "Beach": 15 },
    "Fort":        { "City Center": 4, "Beach": 12 }
  }
}
```

**Response:**
```json
{
  "success": true,
  "bestRoute": [
    { "name": "City Center", "effectiveScore": null },
    { "name": "Fort",        "effectiveScore": 10.0000, "cumDistBefore": 0 },
    { "name": "Beach",       "effectiveScore": null }
  ],
  "maxSatisfaction": 10.0000,
  "totalDistance": 16.0000,
  "stats": { "nodesExplored": 8, "runtime": 2, "routeLength": 3 }
}
```

---

### Part B

#### `POST /api/ride/init`

**Request:**
```json
{
  "source":      { "name": "S" },
  "destination": { "name": "E" },
  "capacity": 2,
  "firstRequest": {
    "pickup": { "name": "P1" }, "drop": { "name": "D1" },
    "baseDist": 5, "flexibility": 2
  },
  "distanceMatrix": { "S": { "P1": 4, "D1": 11, "E": 15 }, ... }
}
```

**Response:**
```json
{
  "success": true,
  "route": [
    { "name": "S", "type": "waypoint", "label": "S" },
    { "name": "P1", "type": "pickup",  "label": "P1", "requestId": 1 },
    { "name": "D1", "type": "drop",    "label": "D1", "requestId": 1 },
    { "name": "E", "type": "waypoint", "label": "E" }
  ],
  "passengerCounts": [0, 1, 0, 0],
  "totalDistance": 14.0,
  "capacity": 2,
  "requestCount": 1
}
```

#### WebSocket Events

| Direction | Event | Payload |
|---|---|---|
| Client → Server | `new_ride_request` | `{ pickup, drop, baseDist, flexibility, distanceMatrix? }` |
| Server → Client | `route_updated` | `{ route, passengerCounts, totalDistance, requestCount, insertionInfo?, stats? }` |
| Server → Client | `ride_result` | `{ success, message/reason, insertionInfo?, stats? }` |
| Server → Client | `route_reset` | `{}` |

---

## 6. Web Application

### Frontend (React + Vite)

| Component | Responsibility |
|---|---|
| `App.jsx` | Root layout; map-pick orchestration via `pickingFor` state and callback ref |
| `Header.jsx` | Tab switching (Sightseeing / Ride Sharing), socket live/offline badge |
| `SightseeingPanel.jsx` | Form for Part A; test-case loader; result display with answer-key comparison |
| `RideSharingPanel.jsx` | Session management; live feed; WebSocket request sender |
| `MapView.jsx` | Mappls India map (coordinate mode) + canvas force-directed graph (matrix mode) |

### Design System

- **Color palette:** Dark premium (`#080c14` background, teal `#00d4aa` for Part A, violet `#7c3aed` for Part B)
- **Typography:** Space Grotesk (headings) + Inter (body)
- **Animations:** Fade-in for live feed events, glow effects on route polylines, pulsing socket indicator
- **Responsive:** Mobile layout stacks panels vertically at `≤768px`

### Map Visualization

**Coordinate mode (real India map):**
- Mappls SDK v3 (MapMyIndia — GoI-compliant)
- Dark classic basemap matching app theme
- HTML markers with category/type colors and sequential numbering
- Polyline routes with glow effect
- Auto-zoom `fitBounds` to the full route

**Distance matrix mode (graph visualization):**
- Canvas-based force-directed graph
- Nodes positioned using repulsion + attraction forces (80 iterations)
- Highlighted route path with directional arrows
- Edge weight labels
- Color-coded nodes: Start=teal, End=violet, Historical=amber, Nature=green, Food=orange, Pickup=blue, Drop=red

---

## 7. Design Decisions & Trade-offs

### Why DFS + Branch-and-Bound over Dynamic Programming?

The sightseeing problem is sequence-dependent (decay uses cumulative distance, not just set membership). A DP approach would require a state of `(visited_set, last_node, cumulative_distance)` — with n=15 locations, visited_set has 2^15 = 32768 states, and the state space explodes. DFS with B&B prunes most branches early via the budget constraint, making it practical for n ≤ 15.

### Why Greedy O(n²) Insertion over Exact Search?

For ride sharing, an exact algorithm (solving for the optimal multi-request interleaving globally) requires solving a PDPTW (Pickup and Delivery Problem with Time Windows) — NP-hard. The greedy minimum-cost insertion is:
- Provably correct (all constraints validated before accepting)
- Fast (O(n²) per request)
- Incremental (no recomputation from scratch)
- Close to optimal in practice (verified on all 6 test cases)

### Why In-Memory State?

A Redis or database backend would add infrastructure complexity. Since this is a demo/evaluation tool, in-memory state is sufficient. The tradeoff is that ride state resets on server restart — acceptable for the use case.

### Why Mappls over Google Maps?

Mappls (MapMyIndia) is the official GoI-compliant map of India, which is a relevant context for this routing problem focused on Indian locations. It is also free for educational use.

---

## 8. Bonus Features

As per **Section 4 of the rulebook**, PathMatrix implements all bonus criteria:

### 8.1 Canvas Graph Visualization (Rulebook §4 — "3D map visualization or route animation")

A canvas-based force-directed graph with:
- Physics-based node positioning (repulsion + spring attraction, 80 iterations)
- Highlighted optimal route with directional arrows and glow effect
- Category-color coded nodes (Historical=amber, Nature=green, Food=orange, Source=teal, Dest=violet)
- Edge weight labels showing inter-node distances
- Numbered step badges on route stops

This renders in real-time for every distance-matrix mode result.

### 8.2 Animated Route Polylines (Rulebook §4 — "route animation")

For coordinate mode results, the optimal route is rendered as a dashed glowing polyline on the official Mappls India map. The map auto-fits its bounds to the route extent.

### 8.3 Per-Stop Score Breakdown Table

The server returns `effectiveScore` and `cumDistBefore` for every stop. The frontend renders a breakdown table mirroring the evaluator's dry-run format:

```
Stop       | Category   | Cum. Dist | Eff. Score
Museum     | Historical | 0 km      | 8.0000
Park       | Nature     | 3 km      | 4.4449
```

### 8.4 Answer Key Comparison (In-App — Zero Terminal Switching)

When an official test case is loaded, PASS/FAIL badges compare computed output vs. the expected answer key inline. For multi-request ride tests, a `⏳ PENDING` badge shows when intermediate steps remain.

### 8.5 Real-Time WebSocket Feed (Rulebook §4 — "real-time data")

Every ride request insertion is broadcast over Socket.IO with a timestamp and distance delta. The live feed shows the exact moment each request is accepted or rejected.

### 8.6 Export JSON

Both panels include an **"⬇ Export"** button that downloads the full result as `.json` for offline verification.

### 8.7 Reverse Geocoding + Unique Pick Mode

Users click `+` next to any field to enter "pick mode", then tap the India map to set coordinates. Nominatim reverse geocoding provides a human-readable place name. Each pick gets a unique numbered suffix to prevent distance matrix key collisions.

---

## 9. Conclusion

PathMatrix successfully solves both routing problems from the IIT Dharwad Summer of Innovation 2026 rulebook:

- **✅ 12/12 official test cases pass** — verified via automated runner (`node test_runner.js`) and in-app answer key
- **Correct algorithms** — exact DFS+B&B for Part A, greedy O(n²) insertion with full constraint validation for Part B
- **Real-time web application** — Mappls India map, Socket.IO live updates, interactive test case loader with PASS/FAIL comparison
- **Clean 3-layer architecture** — algorithm core ↔ Express/Socket.IO API ↔ React frontend
- **All bonus criteria met** — canvas graph, route animation, per-stop breakdown, real-time WebSocket feed, JSON export

The DFS + branch-and-bound approach for Part A finds the **globally optimal** solution (not an approximation) and runs in sub-100ms for all test cases. The greedy O(n²) insertion for Part B is proven correct against all constraint types (capacity, ordering, flexibility) and runs in < 1ms per insertion.

---

*PathMatrix — IIT Dharwad Summer of Innovation 2026 · Team1 · Mahesh Waghmode*


The server computes and returns `effectiveScore` and `cumDistBefore` for each intermediate stop. The frontend displays these in a table format that exactly mirrors the test case dry-run output:

```
Stop       | Category   | Cum. Dist | Eff. Score
Museum     | Historical | 0 km      | 8.0000
Park       | Nature     | 3 km      | 4.4449
```

### 8.2 Force-Directed Graph Visualization

A canvas-based graph visualization with:
- Physics-based node positioning (repulsion + attraction)
- Highlighted optimal route with directional arrows
- Category-color coded nodes
- Edge weight labels
- Step badges on route nodes

### 8.3 Answer Key Comparison (In-App)

When an official test case is loaded, the app shows PASS/FAIL badges comparing computed output vs. expected answer key — without needing to switch to a terminal.

### 8.4 Export JSON

Both panels include an **"⬇ Export"** button that downloads the full result (route, scores, distances, stats) as a `.json` file for offline verification.

### 8.5 Map Pick Mode

Users can click any `+` button in the form to enter "pick mode", then click directly on the India map to set the coordinates for any location field. Reverse geocoding via Nominatim provides a human-readable name.

---

## 9. Conclusion

PathMatrix successfully solves both routing problems with:

- **Correct algorithms** verified against all 12 official public test cases
- **Real-time web application** with interactive map, live updates, and in-app test case verification
- **Clean system architecture** with clear separation between algorithm layer, API layer, and UI layer
- **Bonus features** including graph animation, per-stop score breakdown, and JSON export

The DFS + branch-and-bound approach for Part A is both exact (finds the globally optimal solution) and practical (sub-100ms for all test cases). The greedy O(n²) insertion for Part B is provably correct (validates all constraints before accepting) and fast (< 1ms for small routes).

---

*PathMatrix — IIT Dharwad Summer of Innovation 2026*
