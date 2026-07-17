/**
 * Automated test runner for PathMatrix
 * Runs all official test cases against the server and verifies results
 */

const SIGHTSEEING_TESTS = [
  {
    id: "a1",
    label: "Test Case 1 — Easy",
    start: { name: "Start" },
    end: { name: "End" },
    budget: 20,
    threshold: 2,
    locations: [
      { name: "Museum", baseScore: 8, category: "Historical" },
      { name: "Park", baseScore: 6, category: "Nature" },
    ],
    distanceMatrix: {
      Start:  { Start: 0, Museum: 3, Park: 5, End: 10 },
      Museum: { Start: 3, Museum: 0, Park: 4, End: 7  },
      Park:   { Start: 5, Museum: 4, Park: 0, End: 5  },
      End:    { Start: 10, Museum: 7, Park: 5, End: 0  },
    },
    expectedRoute: ["Start", "Museum", "Park", "End"],
    expectedDistance: 12,
    expectedScore: 12.445,
  },
  {
    id: "a2",
    label: "Test Case 2 — Easy",
    start: { name: "Home" },
    end: { name: "Office" },
    budget: 15,
    threshold: 1,
    locations: [
      { name: "Cafe", baseScore: 7, category: "Food" },
      { name: "Waterfall", baseScore: 9, category: "Nature" },
    ],
    distanceMatrix: {
      Home:      { Home: 0, Cafe: 2, Waterfall: 6,  Office: 12 },
      Cafe:      { Home: 2, Cafe: 0, Waterfall: 5,  Office: 10 },
      Waterfall: { Home: 6, Cafe: 5, Waterfall: 0,  Office: 6  },
      Office:    { Home: 12, Cafe: 10, Waterfall: 6, Office: 0  },
    },
    expectedRoute: ["Home", "Cafe", "Waterfall", "Office"],
    expectedDistance: 13,
    expectedScore: 14.369,
  },
  {
    id: "a3",
    label: "Test Case 3 — Medium",
    start: { name: "City Center" },
    end: { name: "Beach" },
    budget: 25,
    threshold: 1,
    locations: [
      { name: "Fort", baseScore: 10, category: "Historical" },
      { name: "Temple", baseScore: 8, category: "Historical" },
      { name: "Garden", baseScore: 7, category: "Nature" },
    ],
    distanceMatrix: {
      "City Center": { "City Center": 0, Fort: 4,  Temple: 6,  Garden: 8, Beach: 15 },
      Fort:          { "City Center": 4, Fort: 0,  Temple: 3,  Garden: 6, Beach: 12 },
      Temple:        { "City Center": 6, Fort: 3,  Temple: 0,  Garden: 4, Beach: 10 },
      Garden:        { "City Center": 8, Fort: 6,  Temple: 4,  Garden: 0, Beach: 7  },
      Beach:         { "City Center": 15, Fort: 12, Temple: 10, Garden: 7, Beach: 0  },
    },
    expectedRoute: ["City Center", "Fort", "Temple", "Garden", "Beach"],
    expectedDistance: 18,
    expectedScore: 18.302,
  },
  {
    id: "a4",
    label: "Test Case 4 — Medium",
    start: { name: "Station" },
    end: { name: "Airport" },
    budget: 30,
    threshold: 1,
    locations: [
      { name: "Zoo", baseScore: 9, category: "Nature" },
      { name: "Restaurant", baseScore: 6, category: "Food" },
      { name: "Mosque", baseScore: 8, category: "Historical" },
      { name: "Mall", baseScore: 5, category: "Food" },
    ],
    distanceMatrix: {
      Station:    { Station: 0, Zoo: 5, Restaurant: 3, Mosque: 7, Mall: 4, Airport: 18 },
      Zoo:        { Station: 5, Zoo: 0, Restaurant: 6, Mosque: 5, Mall: 8, Airport: 14 },
      Restaurant: { Station: 3, Zoo: 6, Restaurant: 0, Mosque: 4, Mall: 2, Airport: 15 },
      Mosque:     { Station: 7, Zoo: 5, Restaurant: 4, Mosque: 0, Mall: 6, Airport: 12 },
      Mall:       { Station: 4, Zoo: 8, Restaurant: 2, Mosque: 6, Mall: 0, Airport: 14 },
      Airport:    { Station: 18, Zoo: 14, Restaurant: 15, Mosque: 12, Mall: 14, Airport: 0 },
    },
    expectedRoute: ["Station", "Restaurant", "Mall", "Mosque", "Zoo", "Airport"],
    expectedDistance: 30,
    expectedScore: 17.182,
  },
  {
    id: "a5",
    label: "Test Case 5 — Hard",
    start: { name: "Hotel" },
    end: { name: "Hilltop" },
    budget: 35,
    threshold: 1,
    locations: [
      { name: "Castle", baseScore: 10, category: "Historical" },
      { name: "Ruins", baseScore: 8, category: "Historical" },
      { name: "Lake", baseScore: 9, category: "Nature" },
      { name: "Forest", baseScore: 7, category: "Nature" },
      { name: "Bistro", baseScore: 6, category: "Food" },
    ],
    distanceMatrix: {
      Hotel:   { Hotel: 0, Castle: 5, Ruins: 8, Lake: 6,  Forest: 10, Bistro: 3, Hilltop: 22 },
      Castle:  { Hotel: 5, Castle: 0, Ruins: 4, Lake: 7,  Forest: 9,  Bistro: 6, Hilltop: 18 },
      Ruins:   { Hotel: 8, Castle: 4, Ruins: 0, Lake: 5,  Forest: 7,  Bistro: 8, Hilltop: 16 },
      Lake:    { Hotel: 6, Castle: 7, Ruins: 5, Lake: 0,  Forest: 4,  Bistro: 7, Hilltop: 14 },
      Forest:  { Hotel: 10, Castle: 9, Ruins: 7, Lake: 4,  Forest: 0,  Bistro: 9, Hilltop: 12 },
      Bistro:  { Hotel: 3, Castle: 6, Ruins: 8, Lake: 7,  Forest: 9,  Bistro: 0, Hilltop: 20 },
      Hilltop: { Hotel: 22, Castle: 18, Ruins: 16, Lake: 14, Forest: 12, Bistro: 20, Hilltop: 0 },
    },
    expectedRoute: ["Hotel", "Bistro", "Castle", "Ruins", "Lake", "Forest", "Hilltop"],
    expectedDistance: 34,
    expectedScore: 19.83,
  },
  {
    id: "a6",
    label: "Test Case 6 — Hard",
    start: { name: "Depot" },
    end: { name: "Lighthouse" },
    budget: 40,
    threshold: 1,
    locations: [
      { name: "Shrine", baseScore: 9, category: "Historical" },
      { name: "Monastery", baseScore: 8, category: "Historical" },
      { name: "Vineyard", baseScore: 7, category: "Nature" },
      { name: "Cliff", baseScore: 9, category: "Nature" },
      { name: "Bakery", baseScore: 5, category: "Food" },
      { name: "Diner", baseScore: 6, category: "Food" },
    ],
    distanceMatrix: {
      Depot:      { Depot: 0, Shrine: 6,  Monastery: 9,  Vineyard: 7,  Cliff: 11, Bakery: 4,  Diner: 5,  Lighthouse: 25 },
      Shrine:     { Depot: 6, Shrine: 0,  Monastery: 4,  Vineyard: 8,  Cliff: 10, Bakery: 7,  Diner: 8,  Lighthouse: 20 },
      Monastery:  { Depot: 9, Shrine: 4,  Monastery: 0,  Vineyard: 6,  Cliff: 8,  Bakery: 9,  Diner: 10, Lighthouse: 18 },
      Vineyard:   { Depot: 7, Shrine: 8,  Monastery: 6,  Vineyard: 0,  Cliff: 5,  Bakery: 8,  Diner: 9,  Lighthouse: 16 },
      Cliff:      { Depot: 11, Shrine: 10, Monastery: 8,  Vineyard: 5,  Cliff: 0,  Bakery: 10, Diner: 11, Lighthouse: 14 },
      Bakery:     { Depot: 4, Shrine: 7,  Monastery: 9,  Vineyard: 8,  Cliff: 10, Bakery: 0,  Diner: 3,  Lighthouse: 22 },
      Diner:      { Depot: 5, Shrine: 8,  Monastery: 10, Vineyard: 9,  Cliff: 11, Bakery: 3,  Diner: 0,  Lighthouse: 21 },
      Lighthouse: { Depot: 25, Shrine: 20, Monastery: 18, Vineyard: 16, Cliff: 14, Bakery: 22, Diner: 21, Lighthouse: 0 },
    },
    expectedRoute: ["Depot", "Shrine", "Monastery", "Cliff", "Vineyard", "Lighthouse"],
    expectedDistance: 39,
    expectedScore: 17.303,
  },
];

const RIDESHARING_TESTS = [
  {
    id: "b1",
    label: "Test Case 1 — Easy",
    source: { name: "S" },
    destination: { name: "E" },
    capacity: 2,
    requests: [
      { pickup: { name: "P1" }, drop: { name: "D1" }, baseDist: 5, flexibility: 2 },
    ],
    distanceMatrix: {
      S:  { S: 0, P1: 4,  D1: 11, E: 15 },
      P1: { S: 4, P1: 0,  D1: 5,  E: 12 },
      D1: { S: 11, P1: 5, D1: 0,  E: 5  },
      E:  { S: 15, P1: 12, D1: 5, E: 0   },
    },
    expectedRoute: ["S", "P1", "D1", "E"],
    expectedDistance: 14,
  },
  {
    id: "b2",
    label: "Test Case 2 — Easy",
    source: { name: "S" },
    destination: { name: "E" },
    capacity: 3,
    requests: [
      { pickup: { name: "P1" }, drop: { name: "D1" }, baseDist: 7, flexibility: 0 },
    ],
    distanceMatrix: {
      S:  { S: 0, P1: 3,  D1: 9,  E: 14 },
      P1: { S: 3, P1: 0,  D1: 7,  E: 12 },
      D1: { S: 9, P1: 7,  D1: 0,  E: 6  },
      E:  { S: 14, P1: 12, D1: 6, E: 0   },
    },
    expectedRoute: ["S", "P1", "D1", "E"],
    expectedDistance: 16,
  },
  {
    id: "b3",
    label: "Test Case 3 — Easy",
    source: { name: "S" },
    destination: { name: "E" },
    capacity: 2,
    requests: [
      { pickup: { name: "P1" }, drop: { name: "D1" }, baseDist: 6, flexibility: 1 },
      { pickup: { name: "P2" }, drop: { name: "D2" }, baseDist: 5, flexibility: 2 },
    ],
    distanceMatrix: {
      S:  { S: 0,  P1: 3,  D1: 8,  P2: 11, D2: 15, E: 20 },
      P1: { S: 3,  P1: 0,  D1: 6,  P2: 9,  D2: 13, E: 17 },
      D1: { S: 8,  P1: 6,  D1: 0,  P2: 4,  D2: 8,  E: 12 },
      P2: { S: 11, P1: 9,  D1: 4,  P2: 0,  D2: 5,  E: 9  },
      D2: { S: 15, P1: 13, D1: 8,  P2: 5,  D2: 0,  E: 6  },
      E:  { S: 20, P1: 17, D1: 12, P2: 9,  D2: 6,  E: 0  },
    },
    expectedRoute: ["S", "P1", "D1", "P2", "D2", "E"],
    expectedDistance: 24,
  },
  {
    id: "b5",
    label: "Test Case 5 — Medium (Interleaving)",
    source: { name: "S" },
    destination: { name: "E" },
    capacity: 2,
    requests: [
      { pickup: { name: "A" }, drop: { name: "B" }, baseDist: 7, flexibility: 2 },
      { pickup: { name: "C" }, drop: { name: "D" }, baseDist: 7, flexibility: 3 },
    ],
    distanceMatrix: {
      S: { S: 0,  A: 4,  C: 7,  B: 10, D: 14, E: 22 },
      A: { S: 4,  A: 0,  C: 4,  B: 7,  D: 11, E: 18 },
      C: { S: 7,  A: 4,  C: 0,  B: 4,  D: 7,  E: 15 },
      B: { S: 10, A: 7,  C: 4,  B: 0,  D: 5,  E: 12 },
      D: { S: 14, A: 11, C: 7,  B: 5,  D: 0,  E: 8  },
      E: { S: 22, A: 18, C: 15, B: 12, D: 8,  E: 0  },
    },
    expectedRoute: ["S", "A", "C", "B", "D", "E"],
    expectedDistance: 25,
  },
];

const SERVER = process.env.SERVER_URL || "http://localhost:3001";

async function testSightseeing(tc) {
  const payload = {
    start: tc.start,
    end: tc.end,
    locations: tc.locations,
    budget: tc.budget,
    threshold: tc.threshold,
    distanceMatrix: tc.distanceMatrix,
  };

  const res = await fetch(`${SERVER}/api/route/sightseeing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  const routeNames = data.bestRoute?.map((s) => s.name) || [];
  const distOk = Math.abs(data.totalDistance - tc.expectedDistance) < 0.5;
  const scoreOk = Math.abs(data.maxSatisfaction - tc.expectedScore) < 0.1;
  const routeOk = JSON.stringify(routeNames) === JSON.stringify(tc.expectedRoute);

  const status = distOk && scoreOk ? "✅ PASS" : "❌ FAIL";
  console.log(`  ${status} ${tc.label}`);
  console.log(`    Route:    ${routeNames.join(" → ")} ${routeOk ? "✓" : "✗ (expected: " + tc.expectedRoute.join(" → ") + ")"}`);
  console.log(`    Distance: ${data.totalDistance} ${distOk ? "✓" : "✗ (expected: " + tc.expectedDistance + ")"}`);
  console.log(`    Score:    ${data.maxSatisfaction} ${scoreOk ? "✓" : "✗ (expected: " + tc.expectedScore + ")"}`);
  console.log(`    Runtime:  ${data.stats?.runtime}ms`);
  return distOk && scoreOk;
}

async function testRidesharing(tc) {
  // Reset first
  await fetch(`${SERVER}/api/ride/reset`, { method: "POST" });

  // Init with first request
  const initPayload = {
    source: tc.source,
    destination: tc.destination,
    capacity: tc.capacity,
    distanceMatrix: tc.distanceMatrix,
  };
  if (tc.requests.length > 0) {
    initPayload.firstRequest = tc.requests[0];
  }

  const initRes = await fetch(`${SERVER}/api/ride/init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(initPayload),
  });
  let data = await initRes.json();
  let finalDistance = data.totalDistance;
  let finalRouteNames = data.route?.map((s) => s.label || s.name) || [];

  // Send additional requests via REST
  for (let i = 1; i < tc.requests.length; i++) {
    const req = tc.requests[i];
    const payload = {
      pickup: req.pickup,
      drop: req.drop,
      baseDist: req.baseDist,
      flexibility: req.flexibility,
      distanceMatrix: tc.distanceMatrix,
    };
    
    const reqRes = await fetch(`${SERVER}/api/ride/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const reqData = await reqRes.json();
    if (reqData.success) {
      finalDistance = reqData.totalDistance;
      finalRouteNames = reqData.route?.map((s) => s.label || s.name) || [];
    }
  }

  const distOk = Math.abs(finalDistance - tc.expectedDistance) < 0.5;

  const status = distOk ? "✅ PASS" : "❌ FAIL";
  console.log(`  ${status} ${tc.label}`);
  console.log(`    Route:    ${finalRouteNames.join(" → ")}`);
  console.log(`    Distance: ${finalDistance} ${distOk ? "✓" : "✗ (expected: " + tc.expectedDistance + ")"}`);
  return distOk;
}

async function main() {
  console.log("\n═══════════════════════════════════════════════════");
  console.log("  PathMatrix Test Runner — Official Public Tests");
  console.log("═══════════════════════════════════════════════════\n");

  let passed = 0;
  let total = 0;

  console.log("── Part A: Sightseeing Route Optimization ──\n");
  for (const tc of SIGHTSEEING_TESTS) {
    total++;
    const ok = await testSightseeing(tc);
    if (ok) passed++;
    console.log("");
  }

  console.log("\n── Part B: Dynamic Ride Sharing ──\n");
  for (const tc of RIDESHARING_TESTS) {
    total++;
    const ok = await testRidesharing(tc);
    if (ok) passed++;
    console.log("");
  }

  console.log("═══════════════════════════════════════════════════");
  console.log(`  Results: ${passed}/${total} tests passed`);
  console.log("═══════════════════════════════════════════════════\n");
}

main().catch(console.error);
