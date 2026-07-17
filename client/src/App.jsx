import { useState, useCallback, useRef } from "react";
import "./index.css";
import Header from "./components/Header";
import SightseeingPanel from "./components/SightseeingPanel";
import RideSharingPanel from "./components/RideSharingPanel";
import MapView from "./components/MapView";
import { useSocket } from "./hooks/useSocket";

export default function App() {
  const [activeTab, setActiveTab] = useState("sightseeing");
  const [sightseeingResult, setSightseeingResult] = useState(null);
  const [rideState, setRideState] = useState(null);
  const { connected, lastEvent, emitRideRequest } = useSocket();

  // ── Map pick mode state ───────────────────────────────────────────────────
  // pickingFor: human-readable label shown in banner ("Start Point", etc.)
  // pickCallback: function(lat, lng, name) called when user clicks map
  const [pickingFor, setPickingFor] = useState(null);
  const pickCallbackRef = useRef(null);

  /**
   * Called by panels to enter pick mode.
   * @param {string} label – e.g. "Start Point", "loc-2", "Pickup"
   * @param {function} callback – (lat, lng, name) => void
   */
  const handleStartPick = useCallback((label, callback) => {
    // Friendly display label
    const display = label
      .replace("ride-source", "Source")
      .replace("ride-dest", "Destination")
      .replace("fr-pickup", "Initial Pickup")
      .replace("fr-drop", "Initial Drop")
      .replace("nr-pickup", "New Pickup")
      .replace("nr-drop", "New Drop")
      .replace("start", "Start Point")
      .replace("end", "End Point")
      .replace(/loc-(\d+)/, (_, n) => `Location ${parseInt(n) + 1}`);

    pickCallbackRef.current = callback;
    setPickingFor(display);

    // Switch to correct tab if needed
    if (label.startsWith("ride-") || label.startsWith("fr-") || label.startsWith("nr-")) {
      setActiveTab("ridesharing");
    }
  }, []);

  /**
   * Called by MapView when user clicks in pick mode.
   */
  const handlePick = useCallback((lat, lng, name) => {
    if (pickCallbackRef.current) {
      pickCallbackRef.current(lat, lng, name);
      pickCallbackRef.current = null;
    }
    setPickingFor(null);
  }, []);

  /**
   * Cancel pick mode if user presses Escape.
   */
  const handleKeyDown = useCallback((e) => {
    if (e.key === "Escape" && pickingFor) {
      setPickingFor(null);
      pickCallbackRef.current = null;
    }
  }, [pickingFor]);

  return (
    <div className="app" onKeyDown={handleKeyDown} tabIndex={-1}>
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => { setActiveTab(tab); setPickingFor(null); }}
        socketConnected={connected}
      />

      <div className="main-layout">
        {/* ── Side Panel ── */}
        <div className="side-panel">
          {activeTab === "sightseeing" ? (
            <SightseeingPanel
              onResult={(r) => setSightseeingResult(r)}
              onStartPick={handleStartPick}
            />
          ) : (
            <RideSharingPanel
              onRouteUpdate={(s) => setRideState(s)}
              emitRideRequest={emitRideRequest}
              lastEvent={lastEvent}
              onStartPick={handleStartPick}
            />
          )}
        </div>

        {/* ── Map Area ── */}
        <div className="map-area">
          <MapView
            mode={activeTab}
            sightseeingResult={sightseeingResult}
            rideState={rideState}
            pickingFor={pickingFor}
            onPick={handlePick}
          />

          {/* Overlay metrics – Sightseeing */}
          {activeTab === "sightseeing" && sightseeingResult && !pickingFor && (
            <div className="map-overlay-info">
              <div className="map-overlay-title">Route Metrics</div>
              <div className="map-stat">
                <span className="map-stat-label">Satisfaction</span>
                <span className="map-stat-value">{sightseeingResult.maxSatisfaction?.toFixed(3)}</span>
              </div>
              <div className="map-stat">
                <span className="map-stat-label">Distance</span>
                <span className="map-stat-value">{sightseeingResult.totalDistance?.toFixed(2)} km</span>
              </div>
              <div className="map-stat">
                <span className="map-stat-label">Runtime</span>
                <span className="map-stat-value">{sightseeingResult.stats?.runtime} ms</span>
              </div>
              <div className="map-stat">
                <span className="map-stat-label">Nodes</span>
                <span className="map-stat-value">{sightseeingResult.stats?.nodesExplored}</span>
              </div>
            </div>
          )}

          {/* Overlay metrics – Ride Sharing */}
          {activeTab === "ridesharing" && rideState && !pickingFor && (
            <div className="map-overlay-info">
              <div className="map-overlay-title">Ride Metrics</div>
              <div className="map-stat">
                <span className="map-stat-label">Total Dist</span>
                <span className="map-stat-value">{rideState.totalDistance?.toFixed(2)} km</span>
              </div>
              <div className="map-stat">
                <span className="map-stat-label">Stops</span>
                <span className="map-stat-value">{rideState.route?.length ?? 0}</span>
              </div>
              <div className="map-stat">
                <span className="map-stat-label">Requests</span>
                <span className="map-stat-value">{rideState.requestCount ?? 0}</span>
              </div>
              {rideState.insertionInfo && (
                <div className="map-stat">
                  <span className="map-stat-label">+ Distance</span>
                  <span className="map-stat-value">+{rideState.insertionInfo.distanceIncrease} km</span>
                </div>
              )}
            </div>
          )}

          {/* ESC hint while picking */}
          {pickingFor && (
            <div style={{
              position: "absolute",
              bottom: 16,
              right: 16,
              zIndex: 1200,
              background: "rgba(8,12,20,0.85)",
              backdropFilter: "blur(8px)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 8,
              padding: "8px 14px",
              fontSize: 12,
              color: "var(--text-muted)",
              fontFamily: "Inter, sans-serif",
              pointerEvents: "none",
            }}>
              Press <kbd style={{ background: "var(--bg-card)", padding: "2px 6px", borderRadius: 4, color: "var(--text-secondary)" }}>Esc</kbd> to cancel
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
