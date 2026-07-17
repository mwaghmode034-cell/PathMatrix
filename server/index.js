const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const {
  calculateSightseeingRoute,
} = require("./algorithms/sightseeing");
const {
  evaluateInsertion,
  calcPassengerCounts,
  routeDistance,
  getDistFn,
} = require("./algorithms/ridesharing");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

app.use(cors());
app.use(express.json());

// ==========================================
// IN-MEMORY STATE (replaces Redis for portability)
// ==========================================
let rideState = {
  activeRoute: [],
  requests: [],
  capacity: 4,
  totalDistance: 0,
  distanceMatrix: null, // distance matrix for name-based lookups
};

// ==========================================
// REST API ROUTES
// ==========================================

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Part A: Sightseeing Route Optimization
app.post("/api/route/sightseeing", (req, res) => {
  try {
    const { start, end, locations, budget, threshold, distanceMatrix } = req.body;

    // Validate inputs
    if (!start || !end || !locations || !budget || threshold === undefined) {
      return res.status(400).json({
        error: "Missing required fields: start, end, locations, budget, threshold",
      });
    }
    if (!Array.isArray(locations) || locations.length === 0) {
      return res.status(400).json({ error: "locations must be a non-empty array" });
    }
    if (budget <= 0) {
      return res.status(400).json({ error: "budget must be positive" });
    }
    if (threshold < 1) {
      return res.status(400).json({ error: "threshold must be >= 1" });
    }

    const result = calculateSightseeingRoute(
      start,
      end,
      locations,
      parseFloat(budget),
      parseInt(threshold),
      distanceMatrix
    );

    res.json({ success: true, ...result });
  } catch (err) {
    console.error("Sightseeing error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Part B: Initialize ride sharing session
app.post("/api/ride/init", (req, res) => {
  try {
    const { source, destination, capacity, firstRequest, distanceMatrix } = req.body;

    if (!source || !destination || !capacity) {
      return res.status(400).json({ error: "Missing source, destination, or capacity" });
    }

    const sourceStop = { ...source, type: "waypoint", label: source.name || "S" };
    const destStop = { ...destination, type: "waypoint", label: destination.name || "D" };

    const distFn = getDistFn([sourceStop, destStop], distanceMatrix);
    rideState = {
      activeRoute: [sourceStop, destStop],
      requests: [],
      capacity: parseInt(capacity),
      totalDistance: routeDistance([sourceStop, destStop], distFn),
      distanceMatrix: distanceMatrix || null,
    };

    // If first request provided, add it
    if (firstRequest) {
      const reqObj = { id: 1, ...firstRequest };
      const result = evaluateInsertion(
        rideState.activeRoute,
        reqObj,
        rideState.requests,
        rideState.capacity,
        rideState.distanceMatrix
      );
      if (result.success) {
        rideState.activeRoute = result.updatedRoute;
        rideState.requests.push(reqObj);
        rideState.totalDistance = result.totalDistance;
      }
    }

    const passengerCounts = calcPassengerCounts(rideState.activeRoute);
    const currentDistFn = getDistFn(rideState.activeRoute, rideState.distanceMatrix);

    res.json({
      success: true,
      route: rideState.activeRoute,
      passengerCounts,
      totalDistance: parseFloat(routeDistance(rideState.activeRoute, currentDistFn).toFixed(4)),
      capacity: rideState.capacity,
      requestCount: rideState.requests.length,
    });

    io.emit("route_updated", {
      route: rideState.activeRoute,
      passengerCounts,
      totalDistance: rideState.totalDistance,
      requestCount: rideState.requests.length,
    });
  } catch (err) {
    console.error("Ride init error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Part B: Get current ride state
app.get("/api/ride/state", (req, res) => {
  const passengerCounts = calcPassengerCounts(rideState.activeRoute);
  res.json({
    route: rideState.activeRoute,
    passengerCounts,
    totalDistance: rideState.totalDistance,
    capacity: rideState.capacity,
    requestCount: rideState.requests.length,
  });
});

// Part B: Reset ride state
app.post("/api/ride/reset", (req, res) => {
  rideState = {
    activeRoute: [],
    requests: [],
    capacity: 4,
    totalDistance: 0,
    distanceMatrix: null,
  };
  io.emit("route_reset", {});
  res.json({ success: true, message: "Ride state reset" });
});

// Part B: Submit new request via REST (for testing)
app.post("/api/ride/request", (req, res) => {
  try {
    const requestData = req.body;
    const newRequest = {
      id: rideState.requests.length + 1,
      pickup: requestData.pickup,
      drop: requestData.drop,
      baseDist: parseFloat(requestData.baseDist),
      flexibility: parseFloat(requestData.flexibility),
    };

    if (rideState.activeRoute.length < 2) {
      return res.status(400).json({ success: false, reason: "No active route." });
    }

    if (requestData.distanceMatrix) {
      if (rideState.distanceMatrix) {
        for (const key of Object.keys(requestData.distanceMatrix)) {
          rideState.distanceMatrix[key] = {
            ...(rideState.distanceMatrix[key] || {}),
            ...requestData.distanceMatrix[key],
          };
        }
      } else {
        rideState.distanceMatrix = requestData.distanceMatrix;
      }
    }

    const result = evaluateInsertion(
      rideState.activeRoute,
      newRequest,
      rideState.requests,
      rideState.capacity,
      rideState.distanceMatrix
    );

    if (result.success) {
      rideState.activeRoute = result.updatedRoute;
      rideState.requests.push(newRequest);
      rideState.totalDistance = result.totalDistance;

      io.emit("route_updated", {
        route: rideState.activeRoute,
        passengerCounts: result.passengerCounts,
        totalDistance: result.totalDistance,
        originalDistance: result.originalDistance,
        insertionInfo: result.insertionInfo,
        stats: result.stats,
        requestCount: rideState.requests.length,
        newRequestId: newRequest.id,
      });

      res.json({
        success: true,
        requestId: newRequest.id,
        route: rideState.activeRoute,
        totalDistance: result.totalDistance,
      });
    } else {
      res.json({ success: false, reason: result.reason });
    }
  } catch (err) {
    res.status(500).json({ success: false, reason: err.message });
  }
});

// ==========================================
// WEBSOCKETS - Real-time ride request insertion
// ==========================================
io.on("connection", (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Send current state to newly connected client
  socket.emit("route_updated", {
    route: rideState.activeRoute,
    passengerCounts: calcPassengerCounts(rideState.activeRoute),
    totalDistance: rideState.totalDistance,
    requestCount: rideState.requests.length,
  });

  socket.on("new_ride_request", (requestData) => {
    console.log("[Socket] New ride request:", requestData);

    try {
      const newRequest = {
        id: rideState.requests.length + 1,
        pickup: requestData.pickup,
        drop: requestData.drop,
        baseDist: parseFloat(requestData.baseDist),
        flexibility: parseFloat(requestData.flexibility),
      };

      if (rideState.activeRoute.length < 2) {
        socket.emit("ride_result", {
          success: false,
          reason: "No active route. Please initialize the ride session first.",
        });
        return;
      }

      // If request includes a distance matrix, update the stored one
      if (requestData.distanceMatrix) {
        // Merge the new matrix entries into the existing one
        if (rideState.distanceMatrix) {
          for (const key of Object.keys(requestData.distanceMatrix)) {
            rideState.distanceMatrix[key] = {
              ...(rideState.distanceMatrix[key] || {}),
              ...requestData.distanceMatrix[key],
            };
          }
        } else {
          rideState.distanceMatrix = requestData.distanceMatrix;
        }
      }

      const result = evaluateInsertion(
        rideState.activeRoute,
        newRequest,
        rideState.requests,
        rideState.capacity,
        rideState.distanceMatrix
      );

      if (result.success) {
        rideState.activeRoute = result.updatedRoute;
        rideState.requests.push(newRequest);
        rideState.totalDistance = result.totalDistance;

        // Broadcast to all clients
        io.emit("route_updated", {
          route: rideState.activeRoute,
          passengerCounts: result.passengerCounts,
          totalDistance: result.totalDistance,
          originalDistance: result.originalDistance,
          insertionInfo: result.insertionInfo,
          stats: result.stats,
          requestCount: rideState.requests.length,
          newRequestId: newRequest.id,
        });

        socket.emit("ride_result", {
          success: true,
          requestId: newRequest.id,
          message: `Request #${newRequest.id} inserted successfully`,
          insertionInfo: result.insertionInfo,
          stats: result.stats,
        });
      } else {
        socket.emit("ride_result", {
          success: false,
          reason: result.reason,
          stats: result.stats,
        });
      }
    } catch (err) {
      console.error("[Socket] Error processing ride request:", err);
      socket.emit("ride_result", {
        success: false,
        reason: err.message,
      });
    }
  });

  socket.on("disconnect", () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// ==========================================
// SERVER START
// ==========================================
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\n🚀 PathMatrix Server running on port ${PORT}`);
  console.log(`   REST API: http://localhost:${PORT}/api`);
  console.log(`   WebSocket: ws://localhost:${PORT}\n`);
});
