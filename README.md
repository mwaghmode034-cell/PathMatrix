# PathMatrix — Intelligent Route Planning & Adaptive Optimization System

> **IIT Dharwad · Coding Club · Summer of Innovation 2026**
> **Team:** Team1 | **Developer:** Mahesh

🚀 **[Live Demo (Vercel)](https://team1-pathmatrix.vercel.app/)** | ⚙️ **[Backend API (Render)](https://team1-pathmatrix.onrender.com)**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-19-blue)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-purple)](https://vitejs.dev)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4-black)](https://socket.io)

---

## Table of Contents

1. [Overview](#1-overview)
2. [Quick Start](#2-quick-start)
3. [Project Structure](#3-project-structure)
4. [Algorithms](#4-algorithms)
5. [Using the Web App](#5-using-the-web-app)
6. [Adding & Verifying Test Cases](#6-adding--verifying-test-cases)
7. [Terminal Testing](#7-terminal-testing)
8. [Evaluation Coverage](#8-evaluation-coverage)
9. [Deployment](#9-deployment)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. Overview

PathMatrix solves two intelligent routing problems from the IIT Dharwad Summer of Innovation challenge:

| | Part A | Part B |
|---|---|---|
| **Problem** | Sightseeing Route Optimization | Dynamic Ride Sharing |
| **Goal** | Maximize satisfaction within distance budget | Minimize travel distance while serving all requests |
| **Algorithm** | DFS + Branch-and-Bound Pruning | Greedy O(n²) Minimum-Cost Insertion |
| **Key Formula** | `S_eff = S × e^(−0.1 × d)` | `service_dist ≤ base_dist + Δ` |
| **Transport** | REST API | REST + WebSocket (Socket.IO) |
| **Map** | Mappls India map + Canvas Graph | Same |

---

## 2. Quick Start

### Prerequisites
- **Node.js v18+** — [download here](https://nodejs.org)
- A **Mappls token** (free) — [auth.mappls.com/console](https://auth.mappls.com/console)

### Step 1 — Configure Token
Create `client/.env`:
```env
VITE_MAPPLS_TOKEN=your_mappls_access_token_here
VITE_SERVER_URL=http://localhost:3001
```

### Step 2 — Start Backend
```powershell
cd PathMatrix\server
npm install
npm start
# Server running at http://localhost:3001
```

### Step 3 — Start Frontend
```powershell
cd PathMatrix\client
npm install
npm run dev
# App running at http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## 3. Project Structure

```
PathMatrix/
│
├── client/                          # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx           # Tab bar + socket status badge
│   │   │   ├── SightseeingPanel.jsx # Part A — inputs, results, test loader
│   │   │   ├── RideSharingPanel.jsx # Part B — session management, live feed
│   │   │   └── MapView.jsx          # Mappls map + canvas graph visualization
│   │   ├── data/
│   │   │   └── testCases.js         # ← All 12 official test cases (add yours here)
│   │   ├── hooks/
│   │   │   └── useSocket.js         # Socket.IO real-time hook
│   │   ├── index.css                # Design system
│   │   └── App.jsx                  # Root layout + map-pick coordination
│   └── .env                         # VITE_MAPPLS_TOKEN, VITE_SERVER_URL
│
├── server/
│   ├── algorithms/
│   │   ├── sightseeing.js           # Part A: DFS + branch-and-bound
│   │   └── ridesharing.js           # Part B: greedy insertion + validation
│   ├── index.js                     # Express + Socket.IO server
│   └── test_runner.js               # ← Automated test runner (add your tests here)
│
├── rulebook_extracted.txt           # Problem statement
├── testcases_extracted.txt          # Official public test cases (reference)
└── README.md
```

---

## 4. Algorithms

### Part A — Sightseeing Route Optimizer

**Algorithm: DFS with Branch-and-Bound Pruning**

```
Input : start S, end E, locations L[], budget B, threshold n
Output: route R that maximises Σ S_eff(lᵢ)

1. Pre-sort L by (baseScore / dist_from_start) DESC   ← greedy heuristic
2. Pre-compute all pairwise distances (matrix / Haversine / Euclidean)
3. DFS from S:
     for each unvisited location lᵢ:
       if distSoFar + dist(lᵢ) + dist(lᵢ→E) > B: PRUNE (skip branch)
       effectiveScore = lᵢ.baseScore × exp(−0.1 × distSoFar)
       if category_count[lᵢ.category] ≥ n: effectiveScore × 0.9
       recurse with lᵢ added to path
4. Track global best (route, total satisfaction)
```

**Decay formula:** `S_eff = S × e^(−0.1 × d)` where `d` = cumulative distance *before* reaching the location.

**Complexity:** O(n!) worst case; practical O(n × bᵈ) with pruning. Handles up to ~15 locations in < 100ms.

---

### Part B — Dynamic Ride Sharing

**Algorithm: Greedy O(n²) Minimum-Cost Insertion**

```
Input : activeRoute R, new request (pickup P, drop D, baseDist, flexibility Δ)
Output: updated route or REJECT

for i = 1 to |R|:               ← every possible pickup insertion position
  for j = i to |R|:             ← every possible drop insertion position
    candidate = insert P at i, D at j
    validate candidate:
      1. Passenger count ≤ capacity at every segment
      2. drop index > pickup index for every existing request
      3. ∀ request k: service_dist(Pk→Dk via route) ≤ baseDist_k + Δ_k
    if valid AND dist(candidate) < bestSoFar:
      bestRoute = candidate

return bestRoute (or REJECT if no valid position found)
```

**Complexity:** O(n² × r) per insertion (n = route stops, r = active requests).

---

## 5. Using the Web App

### Part A — Sightseeing Tab

The left panel has two modes you can toggle:

| Mode | When to use |
|---|---|
| **Coordinate Mode** | Real India locations — pick from map or enter lat/lng |
| **Distance Matrix Mode** | Abstract nodes with a given distance table (test cases) |

**Coordinate Mode workflow:**
1. Click `+` next to any field to enter *pick mode* — then click directly on the India map to set a location.
2. Adjust the **Distance Budget** slider (max total km allowed).
3. Adjust the **Category Threshold** slider (max same-category visits before penalty).
4. Click **Optimize Route** → the map animates the optimal path and shows metrics.

**Distance Matrix Mode workflow:**
1. Enter node names (Start, End, intermediate locations) with scores and categories.
2. Paste the NxN distance matrix in the text area using the format:
   ```
        A    B    C
   A    0    3    5
   B    3    0    4
   C    5    4    0
   ```
3. Click **Optimize Route** → a force-directed graph renders the optimal path.

---

### Part B — Dynamic Ride Sharing Tab

**Coordinate Mode:** Pick source, destination, and pickup/drop locations from the India map.

**Distance Matrix Mode:** Enter named stops and a full distance matrix.

**Session flow:**
1. Set source, destination, vehicle capacity, and optionally the first request.
2. Click **Start Ride Session** — the route initializes immediately.
3. While the session is live, fill in a new pickup/drop and click **Send via WebSocket** to insert dynamically.
4. The route updates in real-time — the live feed log records every insertion with timestamps.
5. Click **Reset** to start a fresh session.

---

## 6. Adding & Verifying Test Cases

### 6A — Loading the Official Test Cases (Web App)

All 12 official test cases (6 Part A + 6 Part B) are embedded in the app.

**Part A:**
1. Switch to **Distance Matrix Mode** in the Sightseeing tab.
2. Open the **"Load Official Test Case"** dropdown → pick any test (TC1–TC6).
3. Click **Optimize Route**.
4. The **Answer Key Comparison** section shows `✓ PASS` / `✗ FAIL` for route, distance, and score.

**Part B:**
1. Switch to **Distance Matrix Mode** in the Ride Sharing tab.
2. Open the **"Load Official Test Case"** dropdown → pick any test (B1–B6).
3. Click **Start Ride Session** (initializes with the first request).
4. If the test has a second request, click **Send via WebSocket** to insert it.
5. The **Answer Key Comparison** shows the expected route and whether the distance matches.

---

### 6B — Entering a Custom Test Case (Web App)

#### Custom Part A test (Distance Matrix Mode)

1. Switch to **Distance Matrix Mode**.
2. Enter your **Start** and **End** node names.
3. Click **+ Add Location** for each intermediate location; fill in:
   - Name, Category (Historical / Nature / Food), Score (0–10)
4. Set **Distance Budget** and **Category Threshold** via sliders.
5. Paste your **distance matrix** — one row per line, first row = column headers:
   ```
        Start  LocA  LocB  End
   Start   0     4     8    15
   LocA    4     0     3     9
   LocB    8     3     0     6
   End    15     9     6     0
   ```
   The parser accepts space-separated or tab-separated values.
6. When the matrix parses successfully, a green **"✓ Parsed (N nodes)"** badge appears.
7. Click **Optimize Route** to run.

#### Custom Part A test (Coordinate Mode)

1. Stay in **Coordinate Mode**.
2. Enter Start/End names + coordinates (or use the `+` map picker).
3. Add locations with lat/lng, category, and score.
4. Haversine distances are computed automatically — no matrix needed.
5. Click **Optimize Route**.

#### Custom Part B test (Distance Matrix Mode)

1. Switch to **Distance Matrix Mode** in the Ride Sharing tab.
2. Enter **Source** and **Destination** node names.
3. Set **Vehicle Capacity**.
4. Fill in the **Initial Request**: pickup name, drop name, base distance, flexibility (Δ).
5. Paste the **distance matrix** (same format as Part A).
6. Click **Start Ride Session**.
7. To add more dynamic requests, fill the **"Send New Ride Request"** form and click **Send via WebSocket**.

---

### 6C — Adding a Permanent Test Case to the App

To add a new test case that appears in the "Load Official Test Case" dropdown:

**Open** `client/src/data/testCases.js`.

#### Part A — add to the `SIGHTSEEING_TESTS` array:

```js
{
  id: "a7",                          // unique ID
  label: "My Custom TC — Medium",    // shown in dropdown
  description: "Optional description shown below the dropdown",
  start: { name: "Alpha" },
  end:   { name: "Omega" },
  budget: 30,
  threshold: 1,
  locations: [
    { name: "SiteX", baseScore: 8, category: "Historical" },
    { name: "SiteY", baseScore: 7, category: "Nature" },
    { name: "SiteZ", baseScore: 9, category: "Food" },
  ],
  distanceMatrix: {
    Alpha: { Alpha: 0, SiteX: 4, SiteY: 7, SiteZ: 10, Omega: 20 },
    SiteX: { Alpha: 4, SiteX: 0, SiteY: 3, SiteZ:  6, Omega: 16 },
    SiteY: { Alpha: 7, SiteX: 3, SiteY: 0, SiteZ:  4, Omega: 12 },
    SiteZ: { Alpha:10, SiteX: 6, SiteY: 4, SiteZ:  0, Omega:  9 },
    Omega: { Alpha:20, SiteX:16, SiteY:12, SiteZ:  9, Omega:  0 },
  },
  expectedRoute:   ["Alpha", "SiteX", "SiteY", "SiteZ", "Omega"],  // optional
  expectedDistance: 20,    // optional — shows PASS/FAIL badge
  expectedScore:    18.5,  // optional — shows PASS/FAIL badge
},
```

#### Part B — add to the `RIDESHARING_TESTS` array:

```js
{
  id: "b7",
  label: "My Custom Ride TC",
  source:      { name: "Start" },
  destination: { name: "End" },
  capacity: 2,
  requests: [
    { pickup: { name: "A" }, drop: { name: "B" }, baseDist: 6, flexibility: 2 },
    { pickup: { name: "C" }, drop: { name: "D" }, baseDist: 5, flexibility: 3 },
  ],
  distanceMatrix: {
    Start: { A: 3, B: 9,  C: 6,  D: 12, End: 18 },
    A:     { Start: 3, B: 6,  C: 4,  D: 10, End: 15 },
    B:     { Start: 9, A: 6,  C: 3,  D:  5, End: 10 },
    C:     { Start: 6, A: 4,  B: 3,  D:  5, End: 12 },
    D:     { Start:12, A:10,  B: 5,  C:  5, End:  7 },
    End:   { Start:18, A:15,  B:10,  C: 12, D:  7  },
  },
  expectedRoute:    ["Start", "A", "C", "B", "D", "End"],  // optional
  expectedDistance: 23,   // optional
},
```

Save the file — the dropdown updates immediately (hot reload).

---

### 6D — Adding a Test to the Automated Test Runner

Open `server/test_runner.js` and add to the appropriate array (`SIGHTSEEING_TESTS` or `RIDESHARING_TESTS`) using the same JSON format as above. The test runner will automatically include it in the next run.

---

## 7. Terminal Testing

### 7A — Run All Official Tests (requires server)

```powershell
# Terminal 1 — start server first
cd PathMatrix\server
npm start

# Terminal 2 — run all 12 tests
node test_runner.js
```

Expected output:
```
═══════════════════════════════════════════════════
  PathMatrix Test Runner — Official Public Tests
═══════════════════════════════════════════════════

── Part A: Sightseeing Route Optimization ──

  ✅ PASS Test Case 1 — Easy
    Route:    Start → Museum → Park → End ✓
    Distance: 12 ✓    Score: 12.4449 ✓    Runtime: 2ms

  ✅ PASS Test Case 2 — Easy ...
  ...

── Part B: Dynamic Ride Sharing ──

  ✅ PASS Test Case 1 — Easy
    Route:    S → P1 → D1 → E
    Distance: 14 ✓

  ...

═══════════════════════════════════════════════════
  Results: 10/10 tests passed
═══════════════════════════════════════════════════
```

To run against a different server URL:
```powershell
SERVER_URL=http://your-deployed-url.com node test_runner.js
```

---

### 7B — Test the Algorithm Directly (No Server)

**Part A — custom sightseeing scenario:**

```powershell
cd PathMatrix\server
node -e "
const { calculateSightseeingRoute } = require('./algorithms/sightseeing');

// Define your test scenario
const start = { name: 'Alpha' };
const end   = { name: 'Omega' };
const locations = [
  { name: 'SiteX', baseScore: 8, category: 'Historical' },
  { name: 'SiteY', baseScore: 7, category: 'Nature' },
  { name: 'SiteZ', baseScore: 9, category: 'Food' },
];
const budget    = 30;
const threshold = 1;
const distanceMatrix = {
  Alpha: { SiteX: 4, SiteY: 7, SiteZ: 10, Omega: 20 },
  SiteX: { Alpha: 4, SiteY: 3, SiteZ:  6, Omega: 16 },
  SiteY: { Alpha: 7, SiteX: 3, SiteZ:  4, Omega: 12 },
  SiteZ: { Alpha:10, SiteX: 6, SiteY:  4, Omega:  9 },
  Omega: { Alpha:20, SiteX:16, SiteY: 12, SiteZ:  9 },
};

const r = calculateSightseeingRoute(start, end, locations, budget, threshold, distanceMatrix);
console.log('Route:   ', r.bestRoute.map(s => s.name).join(' → '));
console.log('Score:   ', r.maxSatisfaction);
console.log('Distance:', r.totalDistance, 'km');
console.log('Runtime: ', r.stats.runtime, 'ms');
console.log('Breakdown:');
r.bestRoute.filter(s => s.effectiveScore != null).forEach(s =>
  console.log(' ', s.name, '| cumDist:', s.cumDistBefore, '| eff:', s.effectiveScore)
);
"
```

**Part B — custom ride insertion scenario:**

```powershell
node -e "
const { evaluateInsertion } = require('./algorithms/ridesharing');

const distanceMatrix = {
  S: { A: 3, B: 9, C: 6, D: 12, E: 18 },
  A: { S: 3, B: 6, C: 4, D: 10, E: 15 },
  B: { S: 9, A: 6, C: 3, D:  5, E: 10 },
  C: { S: 6, A: 4, B: 3, D:  5, E: 12 },
  D: { S:12, A:10, B: 5, C:  5, E:  7 },
  E: { S:18, A:15, B:10, C: 12, D:  7 },
};

// Initial route: just S → E
let route = [
  { name: 'S', type: 'waypoint', label: 'S' },
  { name: 'E', type: 'waypoint', label: 'E' },
];
let requests = [];

// Insert first request
const r1 = evaluateInsertion(
  route,
  { id: 1, pickup: { name: 'A' }, drop: { name: 'B' }, baseDist: 6, flexibility: 2 },
  requests, 2, distanceMatrix
);
route = r1.updatedRoute;
requests.push({ id: 1, pickup: { name: 'A' }, drop: { name: 'B' }, baseDist: 6, flexibility: 2 });
console.log('After R1:', route.map(s => s.label || s.name).join(' → '), '| dist:', r1.totalDistance);

// Insert second request dynamically
const r2 = evaluateInsertion(
  route,
  { id: 2, pickup: { name: 'C' }, drop: { name: 'D' }, baseDist: 5, flexibility: 3 },
  requests, 2, distanceMatrix
);
console.log('After R2:', r2.updatedRoute.map(s => s.label || s.name).join(' → '), '| dist:', r2.totalDistance);
console.log('Passengers:', r2.passengerCounts);
console.log('Insertion runtime:', r2.stats.runtime, 'ms');
"
```

---

### 7C — Test via REST API (PowerShell)

Both endpoints accept the same JSON format the web app sends. You can craft any scenario:

**Part A — any custom scenario:**
```powershell
$body = @{
  start  = @{ name = "Alpha" }
  end    = @{ name = "Omega" }
  budget = 30; threshold = 1
  locations = @(
    @{ name = "SiteX"; baseScore = 8; category = "Historical" }
    @{ name = "SiteY"; baseScore = 7; category = "Nature"     }
  )
  distanceMatrix = @{
    Alpha = @{ SiteX = 4; SiteY = 7; Omega = 20 }
    SiteX = @{ Alpha = 4; SiteY = 3; Omega = 16 }
    SiteY = @{ Alpha = 7; SiteX = 3; Omega = 12 }
    Omega = @{ Alpha = 20; SiteX = 16; SiteY = 12 }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method POST -Uri http://localhost:3001/api/route/sightseeing `
  -ContentType "application/json" -Body $body |
  Select-Object maxSatisfaction, totalDistance, @{n='route';e={$_.bestRoute.name -join ' → '}}
```

**Part B — initialize session + add request:**
```powershell
# Step 1: init
$init = @{
  source      = @{ name = "S" }
  destination = @{ name = "E" }
  capacity    = 2
  firstRequest = @{
    pickup = @{ name = "A" }; drop = @{ name = "B" }
    baseDist = 6; flexibility = 2
  }
  distanceMatrix = @{
    S = @{ A = 3; B = 9; E = 18 }
    A = @{ S = 3; B = 6; E = 15 }
    B = @{ S = 9; A = 6; E = 10 }
    E = @{ S = 18; A = 15; B = 10 }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method POST -Uri http://localhost:3001/api/ride/init `
  -ContentType "application/json" -Body $init |
  Select-Object totalDistance, requestCount

# Step 2: add dynamic request
$req = @{
  pickup = @{ name = "C" }; drop = @{ name = "D" }
  baseDist = 5; flexibility = 3
  distanceMatrix = @{
    C = @{ S = 6; A = 4; B = 3; D = 5; E = 12 }
    D = @{ S = 12; A = 10; B = 5; C = 5; E = 7 }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method POST -Uri http://localhost:3001/api/ride/request `
  -ContentType "application/json" -Body $req |
  Select-Object success, totalDistance
```

**Check current ride state at any time:**
```powershell
Invoke-RestMethod http://localhost:3001/api/ride/state
```

**Reset the session:**
```powershell
Invoke-RestMethod -Method POST http://localhost:3001/api/ride/reset
```

---

## 8. Evaluation Coverage

| Criterion | Weight | What we deliver |
|---|---|---|
| **Algorithm Performance** | 40% | All 12 official test cases pass; correct decay, penalty, capacity, flexibility, and ordering constraints |
| **Algorithm Efficiency** | 20% | Runtime shown in ms for every result; DFS prunes aggressively; ride insertion is incremental |
| **Distance Optimization** | 15% | Sightseeing: budget-constrained optimal; Ride Sharing: minimum-cost insertion among all valid positions |
| **Web Application** | 25% | Real-time Socket.IO, India map (Mappls), interactive test loader, in-app answer key comparison |
| **🌟 Bonus: Animation** | +15% | Canvas force-directed graph, route polylines with glow, per-stop score breakdown table |

---

## 9. Deployment

### Option A — Local (instant)
```powershell
cd server && npm start          # Terminal 1
cd client && npm run dev        # Terminal 2
# Open http://localhost:5173
```

### Option B — Free Cloud (Render + Vercel)

**Backend → [render.com](https://render.com)**
- New Web Service → connect GitHub repo
- Root Directory: `server` | Build: `npm install` | Start: `node index.js`

**Frontend → [vercel.com](https://vercel.com)**
- New Project → import repo | Root Directory: `client` | Framework: Vite
- Environment Variables:
  - `VITE_MAPPLS_TOKEN` = your Mappls token
  - `VITE_SERVER_URL` = your Render backend URL

### Option C — Quick Share (ngrok)
```powershell
ngrok http 5173    # after starting locally — share the printed HTTPS URL
```

---

## 10. Troubleshooting

| Issue | Fix |
|---|---|
| Map shows blank | Add `VITE_MAPPLS_TOKEN` to `client/.env` and restart `npm run dev` |
| Header shows "Offline" | Backend not running — run `npm start` in `server/` |
| Matrix shows "✗ Invalid format" | First row must be column headers; values space/tab separated |
| Test runner fails with ECONNREFUSED | Start the server first: `npm start` in `server/` |
| Custom test case not in dropdown | Check that the `id` field is unique in `testCases.js` |
| Render free tier cold start | First request after inactivity takes ~30s — expected on free tier |

---

*PathMatrix — IIT Dharwad Summer of Innovation 2026*
