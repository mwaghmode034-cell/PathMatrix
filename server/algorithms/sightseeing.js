/**
 * PathMatrix - Part A: Sightseeing Route Optimizer
 * Algorithm: DFS with branch-and-bound pruning
 * Formula: S_effective = S_base × e^(-0.1 × cumulative_distance)
 * Penalty: 10% if category count exceeds threshold
 */

/**
 * Calculate Euclidean distance between two coordinate points
 */
function euclideanDistance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate Haversine distance between two lat/lng points (in km)
 */
function haversineDistance(a, b) {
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
 * Get distance between two nodes (auto-detect coord type)
 */
function getDistance(a, b) {
  if (a.lat !== undefined && b.lat !== undefined) {
    return haversineDistance(a, b);
  }
  return euclideanDistance(a, b);
}

/**
 * Main sightseeing optimization using DFS + pruning
 * @param {Object} start - { name, x, y } or { name, lat, lng }
 * @param {Object} end - same as start
 * @param {Array} locations - Array of { name, x, y/lat, lng, category, baseScore }
 * @param {number} budget - Max distance allowed
 * @param {number} threshold - Max visits per category before penalty
 * @returns {{ bestRoute, maxSatisfaction, totalDistance, stats }}
 */
function calculateSightseeingRoute(
  start,
  end,
  locations,
  budget,
  threshold,
  distanceMatrix = null
) {
  const startTime = Date.now();
  let bestRoute = null;
  let maxSatisfaction = -1;
  let bestDistance = 0;
  let nodesExplored = 0;

  // Pre-compute distances to avoid recalculation
  const allNodes = [start, ...locations, end];
  const distCache = new Map();
  const distKey = (a, b) => `${a.name}|${b.name}`;

  const getMatrixDistance = (a, b) => {
    if (!distanceMatrix) return null;

    const keyA = a.name || a.label || a.id;
    const keyB = b.name || b.label || b.id;

    const getValue = (obj, targetKey) => {
      if (!obj || typeof obj !== "object") return null;
      if (obj[targetKey] != null) return Number(obj[targetKey]);
      const normalizedTarget = targetKey.replace(/\s+/g, "").toLowerCase();
      const candidateKey = Object.keys(obj).find(
        (key) =>
          key === targetKey ||
          key.toLowerCase() === targetKey.toLowerCase() ||
          key.replace(/\s+/g, "").toLowerCase() === normalizedTarget
      );
      if (candidateKey != null && obj[candidateKey] != null) {
        return Number(obj[candidateKey]);
      }
      return null;
    };

    if (Array.isArray(distanceMatrix)) {
      // Support 2D matrix form like [headerRow, row1, row2, ...]
      if (distanceMatrix.length > 0 && Array.isArray(distanceMatrix[0])) {
        const header = distanceMatrix[0];
        const rowIndex = header.findIndex(
          (h) =>
            String(h) === String(keyA) ||
            String(h) === String(a.name) ||
            String(h) === String(a.label)
        );
        const colIndex = header.findIndex(
          (h) =>
            String(h) === String(keyB) ||
            String(h) === String(b.name) ||
            String(h) === String(b.label)
        );

        if (rowIndex !== -1 && colIndex !== -1) {
          const row = distanceMatrix[rowIndex + 1];
          if (row && row[colIndex] != null) {
            return Number(row[colIndex]);
          }
        }
      } else {
        // Support array of row objects: [{name, label, ...values}]
        const matchesNode = (entry, targetKey) => {
          if (!entry || typeof entry !== "object") return false;
          const normalizedTarget = String(targetKey).replace(/\s+/g, "").toLowerCase();
          return (
            entry.name === targetKey ||
            entry.label === targetKey ||
            entry.id === targetKey ||
            entry.name?.replace(/\s+/g, "").toLowerCase() === normalizedTarget ||
            entry.label?.replace(/\s+/g, "").toLowerCase() === normalizedTarget ||
            entry.id?.replace(/\s+/g, "").toLowerCase() === normalizedTarget
          );
        };

        const row = distanceMatrix.find((entry) => matchesNode(entry, keyA));
        if (row) {
          const direct = getValue(row, keyB);
          if (direct != null) return direct;
        }

        const reverseRow = distanceMatrix.find((entry) => matchesNode(entry, keyB));
        if (reverseRow) {
          const reverse = getValue(reverseRow, keyA);
          if (reverse != null) return reverse;
        }
      }
    }

    if (distanceMatrix && typeof distanceMatrix === "object" && !Array.isArray(distanceMatrix)) {
      // Support object form { Start: { Museum: 3, End: 10 }, ... }
      const direct = getValue(distanceMatrix[keyA], keyB);
      if (direct != null) return direct;

      const reverse = getValue(distanceMatrix[keyB], keyA);
      if (reverse != null) return reverse;

      // Support { rows: [...], headers: [...] }
      if (Array.isArray(distanceMatrix.rows) && Array.isArray(distanceMatrix.headers)) {
        const rowIndex = distanceMatrix.headers.findIndex(
          (h) => String(h) === String(keyA)
        );
        const colIndex = distanceMatrix.headers.findIndex(
          (h) => String(h) === String(keyB)
        );
        if (rowIndex !== -1 && colIndex !== -1 && distanceMatrix.rows[rowIndex]?.[colIndex] != null) {
          return Number(distanceMatrix.rows[rowIndex][colIndex]);
        }
      }
    }

    return null;
  };

  for (let i = 0; i < allNodes.length; i++) {
    for (let j = 0; j < allNodes.length; j++) {
      if (i !== j) {
        const key = distKey(allNodes[i], allNodes[j]);
        const matrixDist = getMatrixDistance(allNodes[i], allNodes[j]);
        distCache.set(key, matrixDist != null ? matrixDist : getDistance(allNodes[i], allNodes[j]));
      }
    }
  }

  const cachedDist = (a, b) => {
    const key = distKey(a, b);
    if (distCache.has(key)) return distCache.get(key);
    const matrixDist = getMatrixDistance(a, b);
    const d = matrixDist != null ? matrixDist : getDistance(a, b);
    distCache.set(key, d);
    return d;
  };

  // Sort locations by score/distance-from-start ratio (greedy heuristic for DFS ordering)
  const sortedLocations = [...locations].sort((a, b) => {
    const ratioA = a.baseScore / (cachedDist(start, a) + 0.001);
    const ratioB = b.baseScore / (cachedDist(start, b) + 0.001);
    return ratioB - ratioA;
  });

  const routeDistance = (route) => {
    let total = 0;
    for (let i = 0; i < route.length - 1; i++) {
      total += cachedDist(route[i], route[i + 1]);
    }
    return total;
  };

  function dfs(node, distSoFar, path, visited, categories, satisfaction) {
    nodesExplored++;

    // Pruning: check if we can still reach end within budget
    const distToEnd = cachedDist(node, end);
    if (distSoFar + distToEnd > budget) return;

    // Check if at destination
    if (node.name === end.name) {
      if (satisfaction > maxSatisfaction) {
        maxSatisfaction = satisfaction;
        bestRoute = [...path];
        bestDistance = routeDistance(path);
      }
      return;
    }

    // Try visiting each unvisited location
    for (const neighbor of sortedLocations) {
      if (visited.has(neighbor.name)) continue;

      const dist = cachedDist(node, neighbor);
      const newDist = distSoFar + dist;

      // Prune: not enough budget left to visit this and reach end
      if (newDist + cachedDist(neighbor, end) > budget) continue;

      // Score should use the cumulative distance before reaching the next location,
      // matching the public test cases where the first stop gets no decay.
      const scoreDist = distSoFar;
      let decayScore = neighbor.baseScore * Math.exp(-0.1 * scoreDist);

      // Apply category penalty if threshold exceeded
      const catCount = (categories[neighbor.category] || 0) + 1;
      if (catCount > threshold) decayScore *= 0.9;

      const newCategories = {
        ...categories,
        [neighbor.category]: catCount,
      };

      visited.add(neighbor.name);
      dfs(
        neighbor,
        newDist,
        [...path, neighbor],
        visited,
        newCategories,
        satisfaction + decayScore
      );
      visited.delete(neighbor.name);
    }

    // Also try going directly to end from current node
    const directDist = distSoFar + cachedDist(node, end);
    if (directDist <= budget && node.name !== end.name) {
      const endPath = [...path, end];
      const endDist = routeDistance(endPath);
      if (satisfaction > maxSatisfaction) {
        maxSatisfaction = satisfaction;
        bestRoute = endPath;
        bestDistance = endDist;
      }
    }
  }

  dfs(start, 0, [start], new Set(), {}, 0);

  // If no route found (end unreachable within budget), return direct route
  const directDist = cachedDist(start, end);
  if (!bestRoute) {
    bestRoute = [start, end];
    bestDistance = directDist;
    maxSatisfaction = 0;
  }

  const runtime = Date.now() - startTime;

  // Compute per-stop effective score for detailed breakdown (used by UI)
  let cumulDist = 0;
  const categoryTracker = {};
  const routeBreakdown = bestRoute.map((stop, idx) => {
    if (idx === 0 || idx === bestRoute.length - 1) {
      return { ...stop, effectiveScore: null, cumDist: cumulDist };
    }
    const prevStop = bestRoute[idx - 1];
    const leg = cachedDist(prevStop, stop);
    const scoreDist = cumulDist; // score uses distance BEFORE reaching
    let effective = stop.baseScore * Math.exp(-0.1 * scoreDist);
    const catCount = (categoryTracker[stop.category] || 0) + 1;
    categoryTracker[stop.category] = catCount;
    if (catCount > threshold) effective *= 0.9;
    cumulDist += leg;
    return { ...stop, effectiveScore: parseFloat(effective.toFixed(4)), cumDistBefore: parseFloat(scoreDist.toFixed(4)) };
  });
  // Update start cumDist AFTER computing breakdown
  // Final leg to end
  if (bestRoute.length > 1) {
    const last = bestRoute[bestRoute.length - 2];
    cumulDist += cachedDist(last, bestRoute[bestRoute.length - 1]);
  }

  return {
    bestRoute: routeBreakdown,
    maxSatisfaction: parseFloat(maxSatisfaction.toFixed(4)),
    totalDistance: parseFloat(bestDistance.toFixed(4)),
    stats: {
      nodesExplored,
      runtime,
      routeLength: bestRoute.length,
    },
  };
}

module.exports = { calculateSightseeingRoute, getDistance };
