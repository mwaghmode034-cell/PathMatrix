import { useState, useEffect, useRef } from "react";
import {
  RIDESHARING_TESTS,
  matrixToText,
  parseMatrixText,
} from "../data/testCases";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";


// Real India sample – Mumbai ride sharing (coordinate mode)
const INDIA_RIDE = {
  source: { name: "Chhatrapati Shivaji Terminus", lat: "18.9398", lng: "72.8355" },
  dest: { name: "Bandra Terminus", lat: "19.0543", lng: "72.8403" },
  capacity: 3,
  firstRequest: {
    pickup: { name: "Marine Lines", lat: "18.9438", lng: "72.8228" },
    drop: { name: "Dadar", lat: "19.0178", lng: "72.8478" },
    baseDist: "9",
    flexibility: "3",
  },
};

const INDIA_REQ2 = {
  pickup: { name: "Grant Road", lat: "18.9634", lng: "72.8171" },
  drop: { name: "Matunga", lat: "19.0278", lng: "72.8568" },
  baseDist: "10",
  flexibility: "2",
};

function PickBtn({ id, onClick, label }) {
  return (
    <button
      id={id}
      onClick={onClick}
      title={`Pick ${label} from map`}
      style={{
        background: "var(--accent-violet-dim)",
        border: "1px solid rgba(124,58,237,0.3)",
        borderRadius: 6,
        color: "var(--accent-violet-bright)",
        cursor: "pointer",
        fontSize: 15,
        padding: "6px 9px",
        flexShrink: 0,
        transition: "all 0.15s",
        whiteSpace: "nowrap",
      }}
      onMouseOver={(e) => { e.currentTarget.style.background = "var(--accent-violet)"; e.currentTarget.style.color = "white"; }}
      onMouseOut={(e) => { e.currentTarget.style.background = "var(--accent-violet-dim)"; e.currentTarget.style.color = "var(--accent-violet-bright)"; }}
    >
      +
    </button>
  );
}

export default function RideSharingPanel({ onRouteUpdate, emitRideRequest, lastEvent, onStartPick }) {
  // ── Mode toggle ──
  const [matrixMode, setMatrixMode] = useState(false);
  const [selectedTestCase, setSelectedTestCase] = useState("");

  const [source, setSource] = useState(INDIA_RIDE.source);
  const [dest, setDest] = useState(INDIA_RIDE.dest);
  const [capacity, setCapacity] = useState(INDIA_RIDE.capacity);
  const [hasFirstReq, setHasFirstReq] = useState(true);
  const [firstReq, setFirstReq] = useState(INDIA_RIDE.firstRequest);
  const [newReq, setNewReq] = useState(INDIA_REQ2);

  // ── Matrix mode state ──
  const [matrixText, setMatrixText] = useState("");
  const [distanceMatrix, setDistanceMatrix] = useState(null);

  // ── Additional requests for multi-request test cases ──
  const [pendingRequests, setPendingRequests] = useState([]);

  const [sessionActive, setSessionActive] = useState(false);
  const [rideState, setRideState] = useState(null);
  const [initLoading, setInitLoading] = useState(false);
  const [initError, setInitError] = useState(null);
  const [rideResult, setRideResult] = useState(null);
  const [liveFeed, setLiveFeed] = useState([]);
  const feedRef = useRef(null);

  useEffect(() => {
    if (!lastEvent) return;
    const { type, data, ts } = lastEvent;
    if (type === "route_updated" && data.route) {
      setRideState(data);
      onRouteUpdate({ ...data, matrixMode, distanceMatrix });
      addFeed({ ts, message: data.newRequestId ? `Request #${data.newRequestId} inserted (+${data.insertionInfo?.distanceIncrease?.toFixed(2) ?? "?"} km)` : "Route initialized", ok: true });
    }
    if (type === "ride_result") {
      // Don't set rideResult state anymore to avoid the giant alert box
      addFeed({ ts, message: data.success ? `OK: ${data.message}` : `FAIL: ${data.reason}`, ok: data.success });
      if (data.success) {
        setPendingRequests(prev => {
          if (prev.length > 0) {
            const nextList = prev.slice(1);
            setNewReq(nextList.length > 0 ? nextList[0] : { pickup: { name: "" }, drop: { name: "" }, baseDist: "", flexibility: "" });
            return nextList;
          }
          return prev;
        });
      }
    }
    if (type === "route_reset") {
      setRideState(null); setSessionActive(false);
      addFeed({ ts, message: "Session reset", ok: true });
    }
  }, [lastEvent]);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [liveFeed]);

  const addFeed = ({ ts, message, ok }) => {
    const time = new Date(ts).toLocaleTimeString("en-IN", { hour12: false });
    setLiveFeed((p) => [...p.slice(-19), { time, message, ok }]);
  };

  const loadSample = () => {
    setMatrixMode(false);
    setSelectedTestCase("");
    setSource(INDIA_RIDE.source);
    setDest(INDIA_RIDE.dest);
    setCapacity(INDIA_RIDE.capacity);
    setHasFirstReq(true);
    setFirstReq(INDIA_RIDE.firstRequest);
    setNewReq(INDIA_REQ2);
    setPendingRequests([]);
    setMatrixText("");
    setDistanceMatrix(null);
    setRideResult(null); setInitError(null);
  };

  // Load a test case from PDF
  const loadTestCase = (testId) => {
    const tc = RIDESHARING_TESTS.find((t) => t.id === testId);
    if (!tc) return;
    setSelectedTestCase(testId);
    setMatrixMode(true);
    setSource({ name: tc.source.name });
    setDest({ name: tc.destination.name });
    setCapacity(tc.capacity);
    setDistanceMatrix(tc.distanceMatrix);
    setMatrixText(matrixToText(tc.distanceMatrix));

    // First request
    if (tc.requests.length > 0) {
      setHasFirstReq(true);
      setFirstReq({
        pickup: { name: tc.requests[0].pickup.name },
        drop: { name: tc.requests[0].drop.name },
        baseDist: String(tc.requests[0].baseDist),
        flexibility: String(tc.requests[0].flexibility),
      });
    } else {
      setHasFirstReq(false);
    }

    // Additional requests (will be sent after init)
    if (tc.requests.length > 1) {
      setPendingRequests(
        tc.requests.slice(1).map((r) => ({
          pickup: { name: r.pickup.name },
          drop: { name: r.drop.name },
          baseDist: String(r.baseDist),
          flexibility: String(r.flexibility),
        }))
      );
      // Pre-load the first pending request into "new request" fields
      const nr = tc.requests[1];
      setNewReq({
        pickup: { name: nr.pickup.name },
        drop: { name: nr.drop.name },
        baseDist: String(nr.baseDist),
        flexibility: String(nr.flexibility),
      });
    } else {
      setPendingRequests([]);
      setNewReq({
        pickup: { name: "" },
        drop: { name: "" },
        baseDist: "",
        flexibility: "",
      });
    }

    setRideResult(null);
    setInitError(null);
    setSessionActive(false);
    setRideState(null);
    setLiveFeed([]);
  };

  // Parse pasted matrix text
  const handleMatrixTextChange = (text) => {
    setMatrixText(text);
    const parsed = parseMatrixText(text);
    setDistanceMatrix(parsed);
  };

  const parseStop = (s) => {
    if (matrixMode) {
      return { name: s.name };
    }
    return { name: s.name, lat: parseFloat(s.lat), lng: parseFloat(s.lng) };
  };

  const handleInit = async () => {
    setInitLoading(true); setInitError(null); setRideResult(null);
    const payload = {
      source: parseStop(source),
      destination: parseStop(dest),
      capacity: parseInt(capacity),
    };

    // Include distance matrix if in matrix mode
    if (matrixMode && distanceMatrix) {
      payload.distanceMatrix = distanceMatrix;
    }

    if (hasFirstReq && firstReq.pickup.name) {
      payload.firstRequest = {
        pickup: parseStop(firstReq.pickup),
        drop: parseStop(firstReq.drop),
        baseDist: parseFloat(firstReq.baseDist),
        flexibility: parseFloat(firstReq.flexibility),
      };
    }
    try {
      const res = await fetch(`${SERVER_URL}/api/ride/init`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Server error");
      const state = { route: data.route, passengerCounts: data.passengerCounts, totalDistance: data.totalDistance, requestCount: data.requestCount };
      setRideState(state);
      onRouteUpdate({ ...state, matrixMode, distanceMatrix });
      setSessionActive(true);
      addFeed({ ts: Date.now(), message: `Session initialized — ${data.route.length} stops`, ok: true });
    } catch (err) {
      setInitError(err.message);
    } finally {
      setInitLoading(false);
    }
  };

  const handleReset = async () => {
    await fetch(`${SERVER_URL}/api/ride/reset`, { method: "POST" });
    setSessionActive(false); setRideState(null); setRideResult(null);
    onRouteUpdate(null); setLiveFeed([]);
  };

  const handleSendRequest = () => {
    const payload = {
      pickup: parseStop(newReq.pickup),
      drop: parseStop(newReq.drop),
      baseDist: parseFloat(newReq.baseDist),
      flexibility: parseFloat(newReq.flexibility),
    };

    // Include distance matrix for name-based lookups
    if (matrixMode && distanceMatrix) {
      payload.distanceMatrix = distanceMatrix;
    }

    emitRideRequest(payload);
  };

  // Find matching expected results for active test case (only valid in matrix mode)
  const activeTC = matrixMode ? RIDESHARING_TESTS.find((t) => t.id === selectedTestCase) : null;

  // Coord field with pick button
  const CoordField = ({ label, value, onChange, idPrefix, pickKey }) => (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
      <div className="form-group">
        <label className="form-label">{label} Name</label>
        <input className="form-input" id={`${idPrefix}-name`} value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="Stop name" />
      </div>
      {!matrixMode && (
        <>
          <div className="form-group" style={{ maxWidth: 90 }}>
            <label className="form-label">Lat</label>
            <input className="form-input" id={`${idPrefix}-lat`} type="number" step="any" value={value.lat}
              onChange={(e) => onChange({ ...value, lat: e.target.value })} />
          </div>
          <div className="form-group" style={{ maxWidth: 90 }}>
            <label className="form-label">Lng</label>
            <input className="form-input" id={`${idPrefix}-lng`} type="number" step="any" value={value.lng}
              onChange={(e) => onChange({ ...value, lng: e.target.value })} />
          </div>
          <div style={{ paddingBottom: 2 }}>
            <PickBtn
              id={`${idPrefix}-pick`}
              label={label}
              onClick={() => onStartPick(pickKey, (lat, lng, name) => onChange({ name, lat: String(lat), lng: String(lng) }))}
            />
          </div>
        </>
      )}
    </div>
  );

  return (
    <>
      <div className="panel-header">
        <div className="panel-title">
          <div className="icon-badge violet">R</div>
          Dynamic Ride Sharing
        </div>
        <div className="panel-desc">
          {matrixMode
            ? <>Enter stops and a distance matrix (test case format)</>
            : <>Click <b style={{ color: "var(--accent-violet-bright)" }}>+</b> on any field to pick location from India map</>
          }
        </div>
      </div>

      <div className="panel-body">
        {/* ── Mode Toggle ── */}
        <div className="mode-toggle-bar">
          <button
            className={`mode-toggle-btn ${!matrixMode ? "active" : ""}`}
            onClick={() => { setMatrixMode(false); setSelectedTestCase(""); setRideResult(null); setInitError(null); }}
            id="btn-ride-coord-mode"
          >
            Coordinate Mode
          </button>
          <button
            className={`mode-toggle-btn ${matrixMode ? "active" : ""}`}
            onClick={() => { setMatrixMode(true); setRideResult(null); setInitError(null); }}
            id="btn-ride-matrix-mode"
          >
            Distance Matrix Mode
          </button>
        </div>

        {/* ── Test Case Selector (matrix mode) ── */}
        {matrixMode && (
          <div className="test-case-selector">
            <label className="form-label" style={{ marginBottom: 6 }}>Load Official Test Case</label>
            <select
              className="form-select"
              id="ridesharing-test-select"
              value={selectedTestCase}
              onChange={(e) => loadTestCase(e.target.value)}
            >
              <option value="">— Select a test case —</option>
              {RIDESHARING_TESTS.map((tc) => (
                <option key={tc.id} value={tc.id}>{tc.label}</option>
              ))}
            </select>
            {activeTC && (
              <div className="test-case-desc">{activeTC.description}</div>
            )}
          </div>
        )}

        {/* ── Coord mode sample loader ── */}
        {!matrixMode && (
          <button className="btn-secondary" onClick={loadSample} id="btn-load-ride-sample">Load Mumbai Example</button>
        )}

        {!sessionActive && (
          <>
            {/* Vehicle */}
            <div className="form-card">
              <div className="form-card-title">Vehicle Setup</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <CoordField label="Source" value={source} onChange={setSource} idPrefix="ride-src" pickKey="ride-source" />
                <CoordField label="Destination" value={dest} onChange={setDest} idPrefix="ride-dst" pickKey="ride-dest" />
              </div>
              <div className="slider-wrapper" style={{ marginTop: 12 }}>
                <div className="slider-label-row">
                  <label className="form-label">Vehicle Capacity (C)</label>
                  <span className="slider-value">{capacity}</span>
                </div>
                <input id="capacity-slider" type="range" min={1} max={8} step={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
              </div>
            </div>

            {/* First Request */}
            <div className="form-card">
              <div className="form-card-title">
                Initial Request
                <label style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontWeight: 400, fontSize: 12 }}>
                  <input type="checkbox" checked={hasFirstReq} onChange={(e) => setHasFirstReq(e.target.checked)} />
                  Include
                </label>
              </div>
              {hasFirstReq && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Pickup</div>
                    <CoordField label="Pickup" value={firstReq.pickup}
                      onChange={(v) => setFirstReq((r) => ({ ...r, pickup: v }))}
                      idPrefix="fr-pickup" pickKey="fr-pickup" />
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Drop-off</div>
                    <CoordField label="Drop" value={firstReq.drop}
                      onChange={(v) => setFirstReq((r) => ({ ...r, drop: v }))}
                      idPrefix="fr-drop" pickKey="fr-drop" />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Base Distance (km)</label>
                      <input className="form-input" id="fr-basedist" type="number" min={0} step={0.1} value={firstReq.baseDist} onChange={(e) => setFirstReq((r) => ({ ...r, baseDist: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Flexibility Δ (km)</label>
                      <input className="form-input" id="fr-flex" type="number" min={0} step={0.1} value={firstReq.flexibility} onChange={(e) => setFirstReq((r) => ({ ...r, flexibility: e.target.value }))} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Distance Matrix (matrix mode only) */}
            {matrixMode && (
              <div className="form-card">
                <div className="form-card-title">
                  Distance Matrix
                  {distanceMatrix && (
                    <span className="matrix-status valid">✓ Parsed ({Object.keys(distanceMatrix).length} nodes)</span>
                  )}
                  {matrixText && !distanceMatrix && (
                    <span className="matrix-status invalid">✗ Invalid format</span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>
                  Paste the NxN distance matrix. First row = column headers, subsequent rows = "Name dist1 dist2 …"
                </div>
                <textarea
                  className="matrix-textarea"
                  id="ridesharing-matrix"
                  rows={Math.min(12, Math.max(5, (matrixText.split("\n").length || 5) + 1))}
                  value={matrixText}
                  onChange={(e) => handleMatrixTextChange(e.target.value)}
                  placeholder={`     S  P1  D1   E\nS    0   4  11  15\nP1   4   0   5  12\nD1  11   5   0   5\nE   15  12   5   0`}
                  spellCheck={false}
                />
              </div>
            )}

            {/* Pending requests info */}
            {matrixMode && pendingRequests.length > 0 && (
              <div className="alert info" id="pending-requests-info">
                {pendingRequests.length} additional request(s) from test case. Initialize first, then send each one via WebSocket.
              </div>
            )}

            {initError && <div className="alert error" id="ride-init-error">! {initError}</div>}

            <button className="btn-primary violet" id="btn-init-ride" onClick={handleInit} disabled={initLoading}>
              {initLoading ? <><div className="spinner" style={{ borderTopColor: "white" }} /> Initializing…</> : <>Start Ride Session</>}
            </button>
          </>
        )}

        {sessionActive && rideState && (
          <>
            {/* Current state */}
            <div className="results-section" id="ride-session-info">
              <div className="results-header">
                <div className="results-title" style={{ color: "var(--accent-violet-bright)" }}>Session Active</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button
                    id="btn-export-ride"
                    title="Export ride route as JSON"
                    style={{
                      background: "var(--accent-violet-dim)", border: "1px solid rgba(124,58,237,0.3)",
                      borderRadius: 6, color: "var(--accent-violet-bright)", cursor: "pointer",
                      fontSize: 11, padding: "3px 8px", fontFamily: "Inter, sans-serif",
                    }}
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(rideState, null, 2)], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a"); a.href = url; a.download = "pathmatrix_ride_result.json"; a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >⬇ Export</button>
                  <button className="btn-secondary btn-danger" style={{ width: "auto", padding: "4px 10px", fontSize: 11 }} id="btn-reset-ride" onClick={handleReset}>Reset</button>
                </div>
              </div>
              <div className="metrics-grid">
                <div className="metric-card violet">
                  <div className="metric-label">Total Distance</div>
                  <div className="metric-value">{rideState.totalDistance?.toFixed(2)}<span className="metric-unit"> km</span></div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Requests</div>
                  <div className="metric-value">{rideState.requestCount ?? 0}<span className="metric-unit"> req</span></div>
                </div>
              </div>

              {/* Answer key comparison for test cases */}
              {activeTC && (
                <div className="answer-key-comparison">
                  <div className="answer-key-title">Answer Key Comparison</div>
                  <div className="answer-key-row">
                    <span className="answer-key-label">Expected Route:</span>
                    <span className="answer-key-value">{activeTC.expectedRoute.join(" → ")}</span>
                  </div>
                  <div className="answer-key-row">
                    <span className="answer-key-label">Expected Distance:</span>
                    <span className="answer-key-value">{activeTC.expectedDistance} km</span>
                    <span className={`answer-key-badge ${pendingRequests.length > 0 ? "pending" : (Math.abs(rideState.totalDistance - activeTC.expectedDistance) < 0.5 ? "pass" : "fail")}`}>
                      {pendingRequests.length > 0 ? "⏳ PENDING" : (Math.abs(rideState.totalDistance - activeTC.expectedDistance) < 0.5 ? "✓ PASS" : "✗ FAIL")}
                    </span>
                  </div>
                  <div className="answer-key-row">
                    <span className="answer-key-label">Got Route:</span>
                    <span className="answer-key-value">{rideState.route?.map((s) => s.label || s.name).join(" → ")}</span>
                  </div>
                </div>
              )}

              <div className="route-sequence">
                <div className="route-sequence-title">Current Route</div>
                <div className="route-stops">
                  {rideState.route?.map((stop, idx) => {
                    const cls = stop.type === "pickup" ? "pickup" : stop.type === "drop" ? "drop" : idx === 0 ? "start" : idx === rideState.route.length - 1 ? "end" : "waypoint";
                    return (
                      <span key={idx} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span className={`route-stop-chip ${cls}`} title={`${rideState.passengerCounts?.[idx] ?? 0} pax`}>
                          {stop.label || stop.name}
                        </span>
                        {idx < rideState.route.length - 1 && <span className="route-arrow">→</span>}
                      </span>
                    );
                  })}
                </div>
              </div>

              {rideState.route && rideState.passengerCounts && (
                <table className="passenger-table" style={{ marginTop: 10 }}>
                  <thead>
                    <tr><th>Stop</th><th>Type</th><th>Passengers</th></tr>
                  </thead>
                  <tbody>
                    {rideState.route.map((stop, idx) => (
                      <tr key={idx}>
                        <td title={stop.lat ? `${stop.lat?.toFixed(4)}, ${stop.lng?.toFixed(4)}` : stop.name}>{stop.label || stop.name}</td>
                        <td style={{ textTransform: "capitalize", color: stop.type === "pickup" ? "var(--accent-blue)" : stop.type === "drop" ? "var(--accent-rose)" : "var(--text-muted)" }}>{stop.type}</td>
                        <td><span className="passenger-badge">{rideState.passengerCounts[idx] ?? 0}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* New request */}
            <div className="form-card">
              <div className="form-card-title" style={{ color: "var(--accent-violet-bright)" }}>Send New Ride Request</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Pickup</div>
                  <CoordField label="Pickup" value={newReq.pickup}
                    onChange={(v) => setNewReq((r) => ({ ...r, pickup: v }))}
                    idPrefix="nr-pickup" pickKey="nr-pickup" />
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Drop-off</div>
                  <CoordField label="Drop" value={newReq.drop}
                    onChange={(v) => setNewReq((r) => ({ ...r, drop: v }))}
                    idPrefix="nr-drop" pickKey="nr-drop" />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Base Distance (km)</label>
                    <input className="form-input" id="nr-basedist" type="number" min={0} step={0.1} value={newReq.baseDist} onChange={(e) => setNewReq((r) => ({ ...r, baseDist: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Flexibility Δ (km)</label>
                    <input className="form-input" id="nr-flex" type="number" min={0} step={0.1} value={newReq.flexibility} onChange={(e) => setNewReq((r) => ({ ...r, flexibility: e.target.value }))} />
                  </div>
                </div>
                <button className="btn-primary violet" id="btn-send-ride-request" onClick={handleSendRequest}>
                  Send via WebSocket
                </button>
              </div>
            </div>

            {/* rideResult alert removed to avoid shadowing live feed */}

            {liveFeed.length > 0 && (
              <div className="live-feed" ref={feedRef} id="live-feed">
                <div className="live-feed-title"><div className="status-dot" /> Live Events</div>
                {liveFeed.map((ev, i) => (
                  <div key={i} className={`live-event ${ev.ok ? "success-event" : "error-event"}`}>
                    <span className="live-time">{ev.time}</span>
                    <span>{ev.message}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
