/**
 * PathMatrix - Part B: Dynamic Ride Sharing
 * Algorithm: Greedy O(n²) insertion with full constraint validation
 *
 * Constraints:
 *  1. Pickup must occur before drop for every request
 *  2. Vehicle capacity C never exceeded at any segment
 *  3. For each active request, service distance ≤ dist_base + flexibility
 *
 * Supports both coordinate-based and distance-matrix-based inputs.
 */

/**
 * Create a distance function from a distance matrix (name-based lookup)
 * @param {Object} matrix - { "A": { "B": 5, "C": 3 }, ... }
 * @returns {Function} (a, b) => distance
 */
function matrixDistFn(matrix) {
  return function (a, b) {
    const nameA = a.name || a.label || a.id;
    const nameB = b.name || b.label || b.id;
    if (!nameA || !nameB) return Infinity;
    if (nameA === nameB) return 0;

    // Direct lookup
    if (matrix[nameA] && matrix[nameA][nameB] != null) {
      return Number(matrix[nameA][nameB]);
    }
    // Reverse lookup (symmetric matrix)
    if (matrix[nameB] && matrix[nameB][nameA] != null) {
      return Number(matrix[nameB][nameA]);
    }

    // Fuzzy key match (handle case/whitespace differences)
    const normalize = (s) => String(s).replace(/\s+/g, "").toLowerCase();
    const normA = normalize(nameA);
    const normB = normalize(nameB);

    for (const rowKey of Object.keys(matrix)) {
      if (normalize(rowKey) === normA) {
        for (const colKey of Object.keys(matrix[rowKey])) {
          if (normalize(colKey) === normB) {
            return Number(matrix[rowKey][colKey]);
          }
        }
      }
    }
    for (const rowKey of Object.keys(matrix)) {
      if (normalize(rowKey) === normB) {
        for (const colKey of Object.keys(matrix[rowKey])) {
          if (normalize(colKey) === normA) {
            return Number(matrix[rowKey][colKey]);
          }
        }
      }
    }

    console.warn(`[matrixDistFn] No distance found for "${nameA}" → "${nameB}"`);
    return Infinity;
  };
}

/**
 * Calculate total distance of a route sequence
 * @param {Array} route - Array of stop objects with x,y or lat,lng or name
 * @param {Function} distFn - Distance function
 */
function routeDistance(route, distFn) {
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    total += distFn(route[i], route[i + 1]);
  }
  return total;
}

/**
 * Calculate passenger count at each stop in a route
 * @param {Array} route - Array of stops with type: 'pickup'|'drop'|'waypoint'
 * @returns {Array} passenger counts at each stop
 */
function calcPassengerCounts(route) {
  let count = 0;
  return route.map((stop) => {
    if (stop.type === "pickup") count++;
    else if (stop.type === "drop") count--;
    return count;
  });
}

/**
 * Validate a candidate route against all constraints
 * @param {Array} route - proposed route sequence
 * @param {Array} requests - all active requests [{id, pickup, drop, baseDist, flexibility}]
 * @param {number} capacity - vehicle capacity
 * @param {Function} distFn - distance function
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateRoute(route, requests, capacity, distFn) {
  // Check 1: Capacity never exceeded
  const passengerCounts = calcPassengerCounts(route);
  for (let i = 0; i < passengerCounts.length; i++) {
    if (passengerCounts[i] > capacity) {
      return { valid: false, reason: `Capacity exceeded at stop ${i}` };
    }
    if (passengerCounts[i] < 0) {
      return { valid: false, reason: `Drop before pickup at stop ${i}` };
    }
  }

  // Check 2: For each request, pickup before drop
  for (const req of requests) {
    const pickupIdx = route.findIndex(
      (s) => s.requestId === req.id && s.type === "pickup"
    );
    const dropIdx = route.findIndex(
      (s) => s.requestId === req.id && s.type === "drop"
    );
    if (pickupIdx === -1 || dropIdx === -1) continue;
    if (pickupIdx >= dropIdx) {
      return {
        valid: false,
        reason: `Pickup after drop for request ${req.id}`,
      };
    }

    // Check 3: Service distance ≤ base_dist + flexibility
    let serviceDist = 0;
    for (let i = pickupIdx; i < dropIdx; i++) {
      serviceDist += distFn(route[i], route[i + 1]);
    }
    const maxAllowed = req.baseDist + req.flexibility;
    if (serviceDist > maxAllowed + 0.0001) {
      return {
        valid: false,
        reason: `Service distance ${serviceDist.toFixed(2)} > allowed ${maxAllowed.toFixed(2)} for request ${req.id}`,
      };
    }
  }

  return { valid: true };
}

/**
 * Euclidean distance function
 */
function euclidean(a, b) {
  const dx = (a.x || a.lng || 0) - (b.x || b.lng || 0);
  const dy = (a.y || a.lat || 0) - (b.y || b.lat || 0);
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Haversine distance function (in km)
 */
function haversine(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const aVal =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return R * 2 * Math.atan2(Math.sqrt(aVal), Math.sqrt(1 - aVal));
}

/**
 * Get appropriate distance function based on route data
 * @param {Array} route - Array of stop objects
 * @param {Object|null} distanceMatrix - Optional distance matrix
 */
function getDistFn(route, distanceMatrix = null) {
  // If a distance matrix is provided, always use it
  if (distanceMatrix && typeof distanceMatrix === "object" && Object.keys(distanceMatrix).length > 0) {
    return matrixDistFn(distanceMatrix);
  }
  // Otherwise detect coordinate type
  if (route.length > 0 && route[0] && (route[0].lat !== undefined || route[0].latitude !== undefined)) {
    return haversine;
  }
  return euclidean;
}

/**
 * Main insertion algorithm for dynamic ride sharing
 * Tries all O(n²) insertion positions for (pickup, drop) pair
 *
 * @param {Array} activeRoute - Current route sequence of stops
 * @param {Object} newRequest - { id, pickup, drop, baseDist, flexibility }
 * @param {Array} allRequests - All existing requests (for constraint validation)
 * @param {number} capacity - Vehicle capacity
 * @param {Object|null} distanceMatrix - Optional distance matrix for name-based lookups
 * @returns {{ success, updatedRoute, insertionInfo, passengerCounts, totalDistance, reason }}
 */
function evaluateInsertion(
  activeRoute,
  newRequest,
  allRequests,
  capacity,
  distanceMatrix = null
) {
  const startTime = Date.now();
  const distFn = getDistFn(activeRoute, distanceMatrix);
  const originalDist = routeDistance(activeRoute, distFn);

  const pickupStop = {
    ...newRequest.pickup,
    type: "pickup",
    requestId: newRequest.id,
    label: `P${newRequest.id}`,
  };
  const dropStop = {
    ...newRequest.drop,
    type: "drop",
    requestId: newRequest.id,
    label: `D${newRequest.id}`,
  };

  const updatedRequests = [...allRequests, newRequest];
  let bestRoute = null;
  let bestDistIncrease = Infinity;
  let bestInsertInfo = null;
  let candidatesTried = 0;

  // Try all valid (pickupPos, dropPos) combinations
  for (let i = 1; i <= activeRoute.length; i++) {
    for (let j = i; j <= activeRoute.length; j++) {
      candidatesTried++;
      const candidate = [
        ...activeRoute.slice(0, i),
        pickupStop,
        ...activeRoute.slice(i, j),
        dropStop,
        ...activeRoute.slice(j),
      ];

      const validation = validateRoute(
        candidate,
        updatedRequests,
        capacity,
        distFn
      );
      if (!validation.valid) continue;

      const newDist = routeDistance(candidate, distFn);
      const distIncrease = newDist - originalDist;

      if (distIncrease < bestDistIncrease) {
        bestDistIncrease = distIncrease;
        bestRoute = candidate;
        bestInsertInfo = {
          pickupPosition: i,
          dropPosition: j,
          distanceIncrease: parseFloat(distIncrease.toFixed(4)),
        };
      }
    }
  }

  const runtime = Date.now() - startTime;

  if (!bestRoute) {
    return {
      success: false,
      reason: "No valid insertion position found within constraints",
      candidatesTried,
      runtime,
    };
  }

  const passengerCounts = calcPassengerCounts(bestRoute);
  const totalDistance = routeDistance(bestRoute, distFn);

  return {
    success: true,
    updatedRoute: bestRoute,
    passengerCounts,
    totalDistance: parseFloat(totalDistance.toFixed(4)),
    originalDistance: parseFloat(originalDist.toFixed(4)),
    insertionInfo: bestInsertInfo,
    stats: {
      candidatesTried,
      runtime,
    },
  };
}

module.exports = {
  evaluateInsertion,
  calcPassengerCounts,
  routeDistance,
  euclidean,
  haversine,
  getDistFn,
  matrixDistFn,
};
