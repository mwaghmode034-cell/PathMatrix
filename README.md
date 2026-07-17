# PathMatrix — Team1's Submission to Summer of Innovation 2026

> **Summer of Innovation (SoI) 2026 · Coding Club, IIT Dharwad**
> **Team:** Team1 | **Developer:** Mahesh Waghmode
> **Project Name:** PathMatrix — Intelligent Route Planning & Adaptive Optimization System

🚀 **[Live Demo → team1-pathmatrix.vercel.app](https://team1-pathmatrix.vercel.app/)**
⚙️ **[Backend API → team1-pathmatrix.onrender.com](https://team1-pathmatrix.onrender.com)**
📄 **[Technical Report (PDF) → Google Drive](https://drive.google.com/file/d/1FLnvf-VihWEmva1Wk1vs34aaKPWCqjBU/view?usp=sharing)**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![React 19](https://img.shields.io/badge/React-19-blue)](https://react.dev)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4-black)](https://socket.io)
[![Vite](https://img.shields.io/badge/Vite-8-purple)](https://vitejs.dev)

---

## 📋 Table of Contents

1. [What This Project Does](#1-what-this-project-does)
2. [Rubric Coverage At a Glance](#2-rubric-coverage-at-a-glance)
3. [Running Locally (5 minutes)](#3-running-locally-5-minutes)
4. [Verifying with Official Test Cases](#4-verifying-with-official-test-cases)
5. [Adding Your Own Test Cases](#5-adding-your-own-test-cases)
6. [Terminal / API Testing](#6-terminal--api-testing)
7. [Algorithms Explained](#7-algorithms-explained)
8. [Project Structure](#8-project-structure)
9. [Bonus Features](#9-bonus-features)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. What This Project Does

PathMatrix is a full-stack web application solving **both** problems from the IIT Dharwad Summer of Innovation 2026 rulebook.

| | **Part A — Sightseeing Optimizer** | **Part B — Dynamic Ride Sharing** |
|---|---|---|
| **Goal** | Maximize satisfaction within a distance budget | Minimize route distance while inserting dynamic requests |
| **Core formula** | `S_eff = S × e^(−0.1 × d)` with category penalty (×0.9) | `service_dist ≤ base_dist + Δ` per request |
| **Algorithm** | DFS + Branch-and-Bound Pruning | Greedy O(n²) Minimum-Cost Insertion |
| **Transport** | REST API (POST) | REST + **WebSocket** (Socket.IO live updates) |
| **Input modes** | Coordinate (Haversine) + Distance Matrix | Coordinate + Distance Matrix |
| **Map** | Mappls India map + Canvas graph (matrix mode) | Same |

---

## 2. Rubric Coverage At a Glance

| Evaluation Criterion | Weight | How our project addresses it |
|---|---|---|
| **Algorithm Performance** | 40% | All 12 official test cases pass. Satisfaction decay (`e^(-0.1d)`), category penalty (10%), pickup-before-drop, capacity, and flexibility constraints are all correctly implemented. |
| **Algorithm Efficiency** | 20% | Runtime shown in ms on every result. DFS prunes infeasible branches early. Ride insertion is incremental — O(n² × r) per request, not a full recompute. |
| **Distance Optimization** | 15% | Sightseeing: globally optimal within budget (exhaustive DFS + B&B). Ride: minimum-cost insertion among all valid pickup/drop position pairs. |
| **Web Application** | 25% | Real-time WebSocket updates, Mappls India map, interactive test case loader with in-app answer key comparison (PASS/FAIL badges), responsive mobile layout. |
| **🌟 Bonus: Visualization** | +15% | Canvas force-directed graph with animated route, glow effects on optimal path, per-stop passenger count table, floating route metrics overlay. |

---

## 3. Running Locally (5 minutes)

### Prerequisites
- **Node.js v18+** → [nodejs.org](https://nodejs.org)
- A **Mappls access token** (free, 5 minutes to get) → [auth.mappls.com/console](https://auth.mappls.com/console)

> **Note for the judge:** The live deployed version at **[team1-pathmatrix.vercel.app](https://team1-pathmatrix.vercel.app/)** already has a valid Mappls token configured and is ready to use immediately without any local setup.

### Step 1 — Configure Token

> **Need a Mappls Token? (It's free & takes 2 mins):**
> 1. Go to [auth.mappls.com/console](https://auth.mappls.com/console) and sign up.
> 2. Go to **APIs & SDKs** → **Credentials**.
> 3. Create a New Project and copy the **REST API Key** (this is your token).

Copy the example env file and fill in your token:
```powershell
cp client/.env.example client/.env
```

Then edit `client/.env`:
```env
VITE_MAPPLS_TOKEN=your_mappls_access_token_here
VITE_SERVER_URL=http://localhost:3001
```

> If you don't have a Mappls token, the app still works fully in **Distance Matrix Mode** (which is the mode used for all official test cases).

### Step 2 — Start the backend

```powershell
cd server
npm install
npm start
# ✅ Server running on http://localhost:3001
# ✅ Socket.IO ready
```

### Step 3 — Start the frontend

```powershell
# Open a new terminal
cd client
npm install
npm run dev
# ✅ App running at http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## 4. Verifying with Official Test Cases

All **6 Part A** and **6 Part B** official test cases from the problem set are pre-loaded into the app. You can verify them in two ways: via the **Web App UI** or via **the automated terminal test runner**.

### Method 1 — Web App (One-Click Verification)

#### Part A — Sightseeing (TC1–TC6)

1. Open the app → you are on the **Sightseeing Optimizer** tab.
2. Click **"Distance Matrix Mode"** toggle button at the top of the left panel.
3. Open the **"Load Official Test Case"** dropdown → select any test (TC1 through TC6).
4. The distance matrix, locations, budget, and threshold all auto-load.
5. Click **"Optimize Route"**.
6. The **Answer Key Comparison** section appears instantly, showing:
   - **Expected Route** — official route from the answer key
   - **Expected Distance** — with `✓ PASS` or `✗ FAIL` badge
   - **Expected Score** — with `✓ PASS` or `✗ FAIL` badge
   - **Got Route** — what our algorithm produced
7. The canvas graph on the right renders the network with the optimal path highlighted and numbered.

#### Part B — Dynamic Ride Sharing (B1–B6)

1. Click the **"Dynamic Ride Sharing"** tab in the header.
2. Click **"Distance Matrix Mode"** toggle.
3. Open the **"Load Official Test Case"** dropdown → select B1 through B6.
4. Click **"Start Ride Session"** — the route with the first request is initialized. The metrics panel shows the initial distance and the Answer Key badge shows **`⏳ PENDING`** if more requests need to be sent.
5. If the test has a second request (auto-loaded into the form), click **"Send via WebSocket"**.
6. The route updates **live** (Socket.IO), the live events feed logs the insertion, and the Answer Key Comparison now shows `✓ PASS` or `✗ FAIL`.
7. The canvas graph shows the updated passenger route.

---

### Method 2 — Automated Terminal Test Runner

The test runner hits the live server API and prints a full pass/fail report.

```powershell
# Terminal 1 — start the server
cd server
npm start

# Terminal 2 — run all tests
node test_runner.js
```

#### Expected output:

```
═══════════════════════════════════════════════════
  PathMatrix Test Runner — Official Public Tests
═══════════════════════════════════════════════════

── Part A: Sightseeing Route Optimization ──

  ✅ PASS  TC1 — Easy
    Route:    Start → Museum → Park → End
    Distance: 12 km ✓    Score: 12.4449 ✓    Runtime: 1ms

  ✅ PASS  TC2 — Easy
  ✅ PASS  TC3 — Medium
  ✅ PASS  TC4 — Medium
  ✅ PASS  TC5 — Hard
  ✅ PASS  TC6 — Hard

── Part B: Dynamic Ride Sharing ──

  ✅ PASS  B1 — Easy   Route: S → P1 → D1 → E  Dist: 14 km ✓
  ✅ PASS  B2 — Easy
  ✅ PASS  B3 — Medium
  ✅ PASS  B4 — Medium
  ✅ PASS  B5 — Hard
  ✅ PASS  B6 — Hard

═══════════════════════════════════════════════════
  Results: 12/12 tests passed   Total runtime: ~45ms
═══════════════════════════════════════════════════
```

To test against the **deployed backend** instead of local:
```powershell
$env:SERVER_URL="https://team1-pathmatrix.onrender.com"; node test_runner.js
```

---

## 5. Adding Your Own Test Cases

### Method A — Add to the Web App Dropdown

Open `client/src/data/testCases.js`.

#### Part A — add to `SIGHTSEEING_TESTS` array:

```js
{
  id: "a7",                           // must be unique
  label: "My Custom TC",              // shown in dropdown
  start: { name: "Alpha" },
  end:   { name: "Omega" },
  budget: 30,
  threshold: 1,                       // max same-category visits without penalty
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
  // Optional — enables PASS/FAIL badge in the app
  expectedRoute:   ["Alpha", "SiteX", "SiteY", "SiteZ", "Omega"],
  expectedDistance: 20,
  expectedScore:    18.5,
},
```

#### Part B — add to `RIDESHARING_TESTS` array:

```js
{
  id: "b7",
  label: "My Custom Ride TC",
  source:      { name: "S" },
  destination: { name: "E" },
  capacity: 2,
  requests: [
    // First request — sent at session init
    { pickup: { name: "A" }, drop: { name: "B" }, baseDist: 6, flexibility: 2 },
    // Additional requests — sent sequentially via WebSocket after init
    { pickup: { name: "C" }, drop: { name: "D" }, baseDist: 5, flexibility: 3 },
  ],
  distanceMatrix: {
    S: { S: 0, A: 4, B: 9,  C: 6,  D: 12, E: 18 },
    A: { S: 4, A: 0, B: 5,  C: 3,  D: 10, E: 15 },
    B: { S: 9, A: 5, B: 0,  C: 4,  D:  5, E: 10 },
    C: { S: 6, A: 3, B: 4,  C: 0,  D:  6, E: 12 },
    D: { S:12, A:10, B: 5,  C: 6,  D:  0, E:  7 },
    E: { S:18, A:15, B:10,  C:12,  D:  7, E:  0 },
  },
  expectedRoute:    ["S", "A", "C", "B", "D", "E"],
  expectedDistance: 22,
},
```

Save → the dropdown updates immediately with Vite hot-reload.

---

### Method B — Add to the Terminal Test Runner

Open `server/test_runner.js` and append to the `SIGHTSEEING_TESTS` or `RIDESHARING_TESTS` array using the same format. Run `node test_runner.js` and your new case is included automatically.

### Method C — Enter Directly in the Web App (No code changes)

**For a one-off custom scenario without editing any files:**

**Part A:**
1. Switch to **Distance Matrix Mode**.
2. Set Start and End names. Click **+ Add Location** for each intermediate stop; fill in Name, Category, Score.
3. Adjust sliders for Distance Budget and Category Threshold.
4. Paste your NxN distance matrix (first row = column headers, space-separated):
   ```
         Start  A    B   End
   Start   0    4    8    15
   A       4    0    3     9
   B       8    3    0     6
   End    15    9    6     0
   ```
5. Green **"✓ Parsed (N nodes)"** badge confirms it parsed correctly.
6. Click **Optimize Route**.

**Part B:**
1. Switch to **Distance Matrix Mode** in the Ride Sharing tab.
2. Fill in Source, Destination, Capacity. Enable and fill the initial request.
3. Paste the distance matrix.
4. Click **Start Ride Session**.
5. Add further dynamic requests via the "Send New Ride Request" form → **Send via WebSocket**.

---

## 6. Terminal / API Testing

### 6A — Direct Algorithm Call (No Server Required)

**Part A:**
```powershell
cd server
node -e "
const { calculateSightseeingRoute } = require('./algorithms/sightseeing');
const r = calculateSightseeingRoute(
  { name: 'Start' }, { name: 'End' },
  [
    { name: 'Museum', baseScore: 8, category: 'Historical' },
    { name: 'Park',   baseScore: 6, category: 'Nature'    },
  ],
  20, 2,
  { Start: { Museum: 3, Park: 5, End: 10 },
    Museum: { Start: 3, Park: 4, End: 7  },
    Park:   { Start: 5, Museum: 4, End: 5 },
    End:    { Start: 10, Museum: 7, Park: 5 } }
);
console.log('Route:   ', r.bestRoute.map(s => s.name).join(' → '));
console.log('Score:   ', r.maxSatisfaction);
console.log('Distance:', r.totalDistance, 'km');
console.log('Runtime: ', r.stats.runtime, 'ms');
"
```

**Part B:**
```powershell
node -e "
const { evaluateInsertion } = require('./algorithms/ridesharing');
const dm = {
  S: { A: 4, B: 9, E: 18 },
  A: { S: 4, B: 5, E: 15 },
  B: { S: 9, A: 5, E: 10 },
  E: { S: 18, A: 15, B: 10 }
};
let route = [{ name:'S', type:'waypoint', label:'S' }, { name:'E', type:'waypoint', label:'E' }];
const r1 = evaluateInsertion(route, { id:1, pickup:{name:'A'}, drop:{name:'B'}, baseDist:5, flexibility:3 }, [], 2, dm);
console.log('After R1:', r1.updatedRoute.map(s=>s.label).join(' → '), '| dist:', r1.totalDistance);
"
```

---

### 6B — REST API (PowerShell, server running)

**Part A:**
```powershell
$body = @{
  start = @{ name = "Start" }; end = @{ name = "End" }
  budget = 20; threshold = 2
  locations = @(
    @{ name = "Museum"; baseScore = 8; category = "Historical" }
    @{ name = "Park";   baseScore = 6; category = "Nature"     }
  )
  distanceMatrix = @{
    Start  = @{ Museum = 3; Park = 5; End = 10 }
    Museum = @{ Start = 3;  Park = 4; End = 7  }
    Park   = @{ Start = 5;  Museum = 4; End = 5 }
    End    = @{ Start = 10; Museum = 7; Park = 5 }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method POST -Uri http://localhost:3001/api/route/sightseeing `
  -ContentType "application/json" -Body $body |
  Select-Object maxSatisfaction, totalDistance, @{n='route';e={$_.bestRoute.name -join ' → '}}
```

**Part B — init + dynamic request:**
```powershell
# Initialize
$init = @{
  source = @{ name = "S" }; destination = @{ name = "E" }; capacity = 2
  firstRequest = @{ pickup = @{ name = "A" }; drop = @{ name = "B" }; baseDist = 5; flexibility = 3 }
  distanceMatrix = @{
    S = @{ A = 4; B = 9;  E = 18 }
    A = @{ S = 4; B = 5;  E = 15 }
    B = @{ S = 9; A = 5;  E = 10 }
    E = @{ S = 18; A = 15; B = 10 }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method POST -Uri http://localhost:3001/api/ride/init `
  -ContentType "application/json" -Body $init | Select-Object totalDistance, requestCount

# Add a dynamic request
$req = @{
  pickup = @{ name = "C" }; drop = @{ name = "D" }; baseDist = 4; flexibility = 2
  distanceMatrix = @{ C = @{ S=6; A=3; B=4; D=5; E=12 }; D = @{ S=12; A=10; B=5; C=5; E=7 } }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method POST -Uri http://localhost:3001/api/ride/request `
  -ContentType "application/json" -Body $req | Select-Object success, totalDistance

# Check state / Reset
Invoke-RestMethod http://localhost:3001/api/ride/state
Invoke-RestMethod -Method POST http://localhost:3001/api/ride/reset
```

---

## 7. Algorithms Explained

### Part A — DFS + Branch-and-Bound

**Problem:** Given locations with satisfaction scores and a travel distance budget, find the ordering that maximises *effective* satisfaction after exponential distance-based decay and optional category penalty.

**Why DFS + B&B?** DP (Held-Karp) requires bitmask over subsets — exponential space. Pure greedy ignores order-dependent decay. DFS with tight pruning is both exact and fast for ≤15 locations.

```
1. Sort locations by (score / dist_from_start) descending — best-first ordering
2. Pre-compute all pairwise distances
3. DFS from Start:
     for each unvisited location L:
       if dist_so_far + dist(L) + dist(L → End) > budget:
         PRUNE — skip entire branch
       eff_score = L.baseScore × exp(-0.1 × dist_so_far)
       if category_count[L.category] >= threshold:
         eff_score × 0.9            ← 10% category penalty
       add L to path, recurse
4. Track global (best_route, max_satisfaction)
```

**Decay formula (Section 1.3 of rulebook):**
```
S_eff = S × e^(−k × d)    where k = 0.1, d = cumulative distance before reaching location
```

**Complexity:** O(n!) theoretical; O(n × b^depth) with pruning. Handles n ≤ 15 in < 100ms.

---

### Part B — Greedy O(n²) Minimum-Cost Insertion

**Problem:** Given a live route and a new request (pickup P, drop D, flexibility Δ), find the cheapest valid insertion or reject.

**Why greedy insertion?** The rulebook specifies real-time dynamic updates — recomputing from scratch defeats the purpose. Greedy insertion is O(n²r) per request and guarantees constraint satisfaction.

```
for i in [1 .. |route|]:               ← pickup insertion position
  for j in [i .. |route|]:             ← drop insertion position
    candidate = insert P at i, D at j
    validate:
      ① capacity: passengers ≤ C at every segment
      ② order: drop index > pickup index for every existing request
      ③ flexibility: service_dist(Pk → Dk via route) ≤ baseDist_k + Δ_k  ∀k
    if valid AND dist(candidate) < best:
      best = candidate

return best (REJECT if none found)
```

---

## 8. Project Structure

```
PathMatrix/
│
├── client/                            # React 19 + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx             # Tab bar + live socket status
│   │   │   ├── SightseeingPanel.jsx   # Part A UI — inputs, results, test loader
│   │   │   ├── RideSharingPanel.jsx   # Part B UI — session, live feed, pending reqs
│   │   │   └── MapView.jsx            # Mappls map + canvas graph visualizer
│   │   ├── data/
│   │   │   └── testCases.js           # ← All 12 official TCs embedded here
│   │   ├── hooks/
│   │   │   └── useSocket.js           # Socket.IO real-time hook
│   │   ├── index.css                  # Full design system (dark mode, glassmorphism)
│   │   └── App.jsx                    # Root layout
│   ├── .env.example                   # Env template
│   └── .env                           # VITE_MAPPLS_TOKEN, VITE_SERVER_URL
│
├── server/
│   ├── algorithms/
│   │   ├── sightseeing.js             # Part A: DFS + branch-and-bound (pure JS)
│   │   └── ridesharing.js             # Part B: greedy insertion + constraint checks
│   ├── index.js                       # Express + Socket.IO server (port 3001)
│   ├── test_runner.js                 # Automated test runner — all 12 TCs
│   └── .env.example                   # Env template
│
├── team1_Technical_Report.pdf         # Final technical report (PDF)
├── technical_report.md                # Markdown version of technical report
└── README.md
```

---

## 9. Bonus Features & Deployment

Our submission implements several bonus features cited in Section 4 of the rulebook:

| Feature | Details |
|---|---|
| **Canvas Graph Visualization** | Force-directed node layout renders the full distance-matrix graph. The optimal route is highlighted in glowing teal/violet with numbered stop badges. |
| **Route Animation** | Dashed polyline animates over the Mappls India map for coordinate-mode routes. |
| **Per-Stop Breakdown** | Score table shows cumulative distance, decay factor, and effective score for each stop. |
| **Passenger Count Table** | Ride Sharing shows passenger count at every segment of the route. |
| **Real-Time WebSocket Feed** | Every ride insertion is pushed to clients via Socket.IO with timestamp and distance delta. |
| **In-App Answer Key** | PASS / FAIL / PENDING badges compare algorithm output against official answer keys, instantly visible without external tooling. |
| **Mobile Responsive** | Full layout works on phones — panel stacks vertically, legend scales down, navigation tabs wrap. |
| **🌐 Live Cloud Deployment** | Fully deployed and accessible online — no local setup required for judges. Frontend on Vercel, backend on Render. |

### Live Deployment (No Setup Required)

The project is **already deployed** and fully functional at:

| | URL |
|---|---|
| 🚀 **Frontend (Web App)** | [team1-pathmatrix.vercel.app](https://team1-pathmatrix.vercel.app/) |
| ⚙️ **Backend API** | [team1-pathmatrix.onrender.com](https://team1-pathmatrix.onrender.com) |

> **Note for judge:** The live app has a valid Mappls token configured. You can run all 12 official test cases directly from the browser without any local setup. The first request to the backend may take ~30 seconds (Render free-tier cold start) — subsequent requests are fast.

### Deployment Architecture

```
Vercel (CDN)                    Render (Node.js server)
┌──────────────────┐            ┌──────────────────────┐
│  React Frontend  │ ─── HTTP ─▶│  Express + Socket.IO │
│  (Vite build)    │ ─── WS ──▶ │  /api/route/...      │
└──────────────────┘            │  /api/ride/...       │
                                └──────────────────────┘
```

### Deploy Yourself (if needed)

**Option A — Local (2 commands):**
```powershell
cd server; npm install; npm start        # Terminal 1 — backend on :3001
cd client; npm install; npm run dev      # Terminal 2 — frontend on :5173
```

**Option B — Free Cloud (Render + Vercel):**
- **Backend → [render.com](https://render.com):** New Web Service → GitHub repo → Root: `server` → Build: `npm install` → Start: `node index.js`
- **Frontend → [vercel.com](https://vercel.com):** New Project → GitHub repo → Root: `client` → Framework: Vite → Env vars: `VITE_SERVER_URL` = your Render URL, `VITE_MAPPLS_TOKEN` = your Mappls token

**Option C — Quick Share (ngrok):**
```powershell
ngrok http 5173    # Share the printed HTTPS URL after starting locally
```

---



## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| Map shows blank / token error | Add `VITE_MAPPLS_TOKEN` to `client/.env` and restart `npm run dev` |
| Header badge shows "Offline" | Backend not running — run `npm start` in `server/` |
| Matrix shows "✗ Invalid format" | First row must be column headers; values must be space or tab-separated numbers |
| Test runner `ECONNREFUSED` | Start the server first in `server/` before running `node test_runner.js` |
| Custom test case not in dropdown | Ensure `id` is unique and the object is inside the correct array (`SIGHTSEEING_TESTS` or `RIDESHARING_TESTS`) |
| Render cold start delay (~30s) | First request after inactivity wakes the free-tier server — expected behaviour |
| Answer Key shows `⏳ PENDING` | The test case has more requests — click **Send via WebSocket** to send the next one |

---

*PathMatrix (Team1) — IIT Dharwad Summer of Innovation 2026 · Mahesh Waghmode*
