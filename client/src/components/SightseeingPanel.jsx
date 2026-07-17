import { useState } from "react";
import {
  SIGHTSEEING_TESTS,
  matrixToText,
  parseMatrixText,
} from "../data/testCases";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";


// Real India sample – Delhi sightseeing loop (coordinate mode)
const INDIA_SAMPLE = {
  start: { name: "India Gate", lat: "28.6129", lng: "77.2295" },
  end: { name: "Humayun's Tomb", lat: "28.5933", lng: "77.2507" },
  budget: 25,
  threshold: 1,
  locations: [
    { name: "Red Fort", lat: "28.6562", lng: "77.2410", category: "Historical", baseScore: "9" },
    { name: "Lodhi Garden", lat: "28.5934", lng: "77.2202", category: "Nature", baseScore: "7" },
    { name: "Chandni Chowk Food St.", lat: "28.6505", lng: "77.2303", category: "Food", baseScore: "8" },
    { name: "Qutub Minar", lat: "28.5245", lng: "77.1855", category: "Historical", baseScore: "9" },
    { name: "Hauz Khas Village", lat: "28.5494", lng: "77.2001", category: "Food", baseScore: "7" },
  ],
};

function emptyLoc() {
  return { name: "", lat: "", lng: "", category: "Historical", baseScore: "" };
}

// Small "pick from map" button
function PickBtn({ id, onClick }) {
  return (
    <button
      id={id}
      onClick={onClick}
      title="Click to pick from map"
      style={{
        background: "var(--accent-teal-dim)",
        border: "1px solid var(--border-accent)",
        borderRadius: 6,
        color: "var(--accent-teal)",
        cursor: "pointer",
        fontSize: 16,
        lineHeight: 1,
        padding: "6px 9px",
        flexShrink: 0,
        transition: "all 0.15s",
        whiteSpace: "nowrap",
      }}
      onMouseOver={(e) => (e.currentTarget.style.background = "var(--accent-teal)", e.currentTarget.style.color = "#080c14")}
      onMouseOut={(e) => (e.currentTarget.style.background = "var(--accent-teal-dim)", e.currentTarget.style.color = "var(--accent-teal)")}
    >
      +
    </button>
  );
}

export default function SightseeingPanel({ onResult, onStartPick }) {
  // ── Mode toggle ──
  const [matrixMode, setMatrixMode] = useState(false);
  const [selectedTestCase, setSelectedTestCase] = useState("");

  // ── Shared state ──
  const [start, setStart] = useState(INDIA_SAMPLE.start);
  const [end, setEnd] = useState(INDIA_SAMPLE.end);
  const [locations, setLocations] = useState(INDIA_SAMPLE.locations);
  const [budget, setBudget] = useState(INDIA_SAMPLE.budget);
  const [threshold, setThreshold] = useState(INDIA_SAMPLE.threshold);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // ── Matrix mode state ──
  const [matrixText, setMatrixText] = useState("");
  const [distanceMatrix, setDistanceMatrix] = useState(null);

  // Called by App when user clicks on map in pick mode
  // field: 'start' | 'end' | 'loc-N'
  const handlePick = (field, lat, lng, name) => {
    if (field === "start") setStart({ name, lat: String(lat), lng: String(lng) });
    else if (field === "end") setEnd({ name, lat: String(lat), lng: String(lng) });
    else if (field.startsWith("loc-")) {
      const idx = parseInt(field.split("-")[1]);
      setLocations((prev) =>
        prev.map((l, i) =>
          i === idx ? { ...l, name, lat: String(lat), lng: String(lng) } : l
        )
      );
    }
  };

  const addLocation = () => {
    if (matrixMode) {
      setLocations((p) => [...p, { name: "", category: "Historical", baseScore: "" }]);
    } else {
      setLocations((p) => [...p, emptyLoc()]);
    }
  };
  const removeLocation = (i) => setLocations((p) => p.filter((_, j) => j !== i));
  const updateLoc = (i, k, v) =>
    setLocations((p) => p.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  // Load Delhi sample (coordinate mode)
  const loadSample = () => {
    setMatrixMode(false);
    setSelectedTestCase("");
    setStart(INDIA_SAMPLE.start);
    setEnd(INDIA_SAMPLE.end);
    setLocations(INDIA_SAMPLE.locations);
    setBudget(INDIA_SAMPLE.budget);
    setThreshold(INDIA_SAMPLE.threshold);
    setMatrixText("");
    setDistanceMatrix(null);
    setResult(null);
    setError(null);
  };

  // Load a test case from PDF
  const loadTestCase = (testId) => {
    const tc = SIGHTSEEING_TESTS.find((t) => t.id === testId);
    if (!tc) return;
    setSelectedTestCase(testId);
    setMatrixMode(true);
    setStart({ name: tc.start.name });
    setEnd({ name: tc.end.name });
    setLocations(
      tc.locations.map((l) => ({
        name: l.name,
        category: l.category,
        baseScore: String(l.baseScore),
      }))
    );
    setBudget(tc.budget);
    setThreshold(tc.threshold);
    setDistanceMatrix(tc.distanceMatrix);
    setMatrixText(matrixToText(tc.distanceMatrix));
    setResult(null);
    setError(null);
  };

  // Parse pasted matrix text
  const handleMatrixTextChange = (text) => {
    setMatrixText(text);
    const parsed = parseMatrixText(text);
    setDistanceMatrix(parsed);
  };

  const handleOptimize = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    let parsedLocs;
    let payload;

    if (matrixMode) {
      // Matrix mode — name-only locations
      parsedLocs = locations
        .filter((l) => l.name && l.baseScore !== "")
        .map((l) => ({
          name: l.name,
          category: l.category,
          baseScore: parseFloat(l.baseScore),
        }));

      if (!distanceMatrix) {
        setError("Please provide a valid distance matrix");
        setLoading(false);
        return;
      }

      payload = {
        start: { name: start.name },
        end: { name: end.name },
        locations: parsedLocs,
        budget,
        threshold,
        distanceMatrix,
      };
    } else {
      // Coordinate mode — lat/lng
      parsedLocs = locations
        .filter((l) => l.name && l.lat !== "" && l.lng !== "" && l.baseScore !== "")
        .map((l) => ({
          name: l.name,
          lat: parseFloat(l.lat),
          lng: parseFloat(l.lng),
          category: l.category,
          baseScore: parseFloat(l.baseScore),
        }));

      payload = {
        start: { name: start.name, lat: parseFloat(start.lat), lng: parseFloat(start.lng) },
        end: { name: end.name, lat: parseFloat(end.lat), lng: parseFloat(end.lng) },
        locations: parsedLocs,
        budget,
        threshold,
      };
    }

    try {
      const res = await fetch(`${SERVER_URL}/api/route/sightseeing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Server error");
      // Pass matrixMode flag + matrix to MapView for graph visualization
      setResult({ ...data, matrixMode, distanceMatrix });
      onResult({ ...data, matrixMode, distanceMatrix });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Find matching expected results for active test case (only valid in matrix mode)
  const activeTC = matrixMode ? SIGHTSEEING_TESTS.find((t) => t.id === selectedTestCase) : null;

  const LatLngInputs = ({ value, onChange, idPrefix, onPick }) => (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
      <div className="form-group">
        <label className="form-label">Name</label>
        <input
          className="form-input"
          id={`${idPrefix}-name`}
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          placeholder="Location name"
        />
      </div>
      {!matrixMode && (
        <>
          <div className="form-group" style={{ maxWidth: 90 }}>
            <label className="form-label">Lat</label>
            <input
              className="form-input"
              id={`${idPrefix}-lat`}
              type="number"
              step="any"
              value={value.lat}
              onChange={(e) => onChange({ ...value, lat: e.target.value })}
              placeholder="28.61"
            />
          </div>
          <div className="form-group" style={{ maxWidth: 90 }}>
            <label className="form-label">Lng</label>
            <input
              className="form-input"
              id={`${idPrefix}-lng`}
              type="number"
              step="any"
              value={value.lng}
              onChange={(e) => onChange({ ...value, lng: e.target.value })}
              placeholder="77.22"
            />
          </div>
          <div style={{ paddingBottom: 2 }}>
            <PickBtn
              id={`${idPrefix}-pick`}
              onClick={() =>
                onStartPick(idPrefix, (lat, lng, name) => {
                  if (typeof onPick === "function") onPick({ name, lat: String(lat), lng: String(lng) });
                })
              }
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
          <div className="icon-badge teal">S</div>
          Sightseeing Optimizer
        </div>
        <div className="panel-desc">
          {matrixMode
            ? <>Enter locations and a distance matrix (test case format)</>
            : <>Click <b style={{ color: "var(--accent-teal)" }}>+</b> next to any field to pick directly from the map</>
          }
        </div>
      </div>

      <div className="panel-body">
        {/* ── Mode Toggle ── */}
        <div className="mode-toggle-bar">
          <button
            className={`mode-toggle-btn ${!matrixMode ? "active" : ""}`}
            onClick={() => { setMatrixMode(false); setSelectedTestCase(""); setResult(null); setError(null); }}
            id="btn-coord-mode"
          >
            Coordinate Mode
          </button>
          <button
            className={`mode-toggle-btn ${matrixMode ? "active" : ""}`}
            onClick={() => { setMatrixMode(true); setResult(null); setError(null); }}
            id="btn-matrix-mode"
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
              id="sightseeing-test-select"
              value={selectedTestCase}
              onChange={(e) => loadTestCase(e.target.value)}
            >
              <option value="">— Select a test case —</option>
              {SIGHTSEEING_TESTS.map((tc) => (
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
          <button className="btn-secondary" onClick={loadSample} id="btn-load-sample">
            Load Delhi Example
          </button>
        )}

        {/* Start */}
        <div className="form-card">
          <div className="form-card-title">Start Point</div>
          <LatLngInputs
            value={start}
            onChange={setStart}
            idPrefix="start"
            onPick={(v) => setStart(v)}
          />
        </div>

        {/* End */}
        <div className="form-card">
          <div className="form-card-title">End Point</div>
          <LatLngInputs
            value={end}
            onChange={setEnd}
            idPrefix="end"
            onPick={(v) => setEnd(v)}
          />
        </div>

        {/* Constraints */}
        <div className="form-card">
          <div className="form-card-title">Constraints</div>
          <div className="slider-wrapper" style={{ marginBottom: 14 }}>
            <div className="slider-label-row">
              <label className="form-label">Distance Budget</label>
              <span className="slider-value">{budget} km</span>
            </div>
            <input id="budget-slider" type="range" min={2} max={500} step={1} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
          </div>
          <div className="slider-wrapper">
            <div className="slider-label-row">
              <label className="form-label">Category Threshold (n)</label>
              <span className="slider-value">{threshold}</span>
            </div>
            <input id="threshold-slider" type="range" min={1} max={10} step={1} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: "var(--text-muted)" }}>
            S_eff = S × e<sup>−0.1d</sup> · (×0.9 if visits &gt; n)
          </div>
        </div>

        {/* Locations */}
        <div className="form-card">
          <div className="form-card-title">Locations ({locations.length})</div>
          <div className="location-list">
            {locations.map((loc, idx) => (
              <div className="location-entry" key={idx}>
                <div className="location-entry-header">
                  <div className="location-num">{idx + 1}</div>
                  <button className="remove-btn" onClick={() => removeLocation(idx)} id={`remove-loc-${idx}`}>×</button>
                </div>
                {matrixMode ? (
                  /* Matrix mode — name, category, score only */
                  <>
                    <div className="form-group">
                      <label className="form-label">Name</label>
                      <input
                        className="form-input"
                        id={`loc-name-${idx}`}
                        value={loc.name}
                        onChange={(e) => updateLoc(idx, "name", e.target.value)}
                        placeholder="e.g. Museum"
                      />
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Category</label>
                        <select className="form-select" id={`loc-cat-${idx}`} value={loc.category} onChange={(e) => updateLoc(idx, "category", e.target.value)}>
                          <option>Historical</option>
                          <option>Nature</option>
                          <option>Food</option>
                        </select>
                      </div>
                      <div className="form-group" style={{ maxWidth: 80 }}>
                        <label className="form-label">Score</label>
                        <input className="form-input" id={`loc-score-${idx}`} type="number" min={0} max={10} step={0.1} value={loc.baseScore} onChange={(e) => updateLoc(idx, "baseScore", e.target.value)} />
                      </div>
                    </div>
                  </>
                ) : (
                  /* Coordinate mode — full fields */
                  <>
                    {/* Name + pick row */}
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                      <div className="form-group">
                        <label className="form-label">Name</label>
                        <input
                          className="form-input"
                          id={`loc-name-${idx}`}
                          value={loc.name}
                          onChange={(e) => updateLoc(idx, "name", e.target.value)}
                          placeholder="e.g. Red Fort"
                        />
                      </div>
                      <div style={{ paddingBottom: 2 }}>
                        <PickBtn
                          id={`loc-pick-${idx}`}
                          onClick={() =>
                            onStartPick(`loc-${idx}`, (lat, lng, name) => {
                              updateLoc(idx, "name", name);
                              updateLoc(idx, "lat", String(lat));
                              updateLoc(idx, "lng", String(lng));
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Latitude</label>
                        <input className="form-input" id={`loc-lat-${idx}`} type="number" step="any" value={loc.lat} onChange={(e) => updateLoc(idx, "lat", e.target.value)} placeholder="28.65" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Longitude</label>
                        <input className="form-input" id={`loc-lng-${idx}`} type="number" step="any" value={loc.lng} onChange={(e) => updateLoc(idx, "lng", e.target.value)} placeholder="77.24" />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Category</label>
                        <select className="form-select" id={`loc-cat-${idx}`} value={loc.category} onChange={(e) => updateLoc(idx, "category", e.target.value)}>
                          <option>Historical</option>
                          <option>Nature</option>
                          <option>Food</option>
                        </select>
                      </div>
                      <div className="form-group" style={{ maxWidth: 80 }}>
                        <label className="form-label">Score</label>
                        <input className="form-input" id={`loc-score-${idx}`} type="number" min={0} max={10} step={0.1} value={loc.baseScore} onChange={(e) => updateLoc(idx, "baseScore", e.target.value)} />
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
            <button className="add-location-btn" onClick={addLocation} id="btn-add-location">
              + Add Location
            </button>
          </div>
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
              id="sightseeing-matrix"
              rows={Math.min(12, Math.max(5, (matrixText.split("\n").length || 5) + 1))}
              value={matrixText}
              onChange={(e) => handleMatrixTextChange(e.target.value)}
              placeholder={`        Start  Museum  Park  End\nStart       0       3     5   10\nMuseum      3       0     4    7\nPark        5       4     0    5\nEnd        10       7     5    0`}
              spellCheck={false}
            />
          </div>
        )}

        <button className="btn-primary" id="btn-optimize" onClick={handleOptimize} disabled={loading}>
          {loading ? <><div className="spinner" /> Optimizing…</> : <>Optimize Route</>}
        </button>

        {error && <div className="alert error" id="sightseeing-error"><span>!</span> {error}</div>}

        {result && (
          <div className="results-section" id="sightseeing-results">
            <div className="results-header">
              <div className="results-title">Optimal Route Found</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  {result.stats?.runtime}ms · {result.stats?.nodesExplored} nodes
                </div>
                <button
                  id="btn-export-result"
                  title="Export result as JSON"
                  style={{
                    background: "var(--accent-teal-dim)", border: "1px solid var(--border-accent)",
                    borderRadius: 6, color: "var(--accent-teal)", cursor: "pointer",
                    fontSize: 11, padding: "3px 8px", fontFamily: "Inter, sans-serif",
                  }}
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a"); a.href = url; a.download = "pathmatrix_sightseeing_result.json"; a.click();
                    URL.revokeObjectURL(url);
                  }}
                >⬇ Export</button>
              </div>
            </div>
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-label">Satisfaction</div>
                <div className="metric-value">{result.maxSatisfaction?.toFixed(3)}<span className="metric-unit"> pts</span></div>
              </div>
              <div className="metric-card violet">
                <div className="metric-label">Total Distance</div>
                <div className="metric-value">{result.totalDistance?.toFixed(2)}<span className="metric-unit"> km</span></div>
              </div>
              <div className="metric-card amber">
                <div className="metric-label">Stops Visited</div>
                <div className="metric-value">{result.stats?.routeLength}<span className="metric-unit"> stops</span></div>
              </div>
              <div className="metric-card blue">
                <div className="metric-label">Budget Used</div>
                <div className="metric-value">
                  {result.totalDistance ? ((result.totalDistance / budget) * 100).toFixed(0) : 0}
                  <span className="metric-unit"> %</span>
                </div>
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
                  <span className={`answer-key-badge ${Math.abs(result.totalDistance - activeTC.expectedDistance) < 0.5 ? "pass" : "fail"}`}>
                    {Math.abs(result.totalDistance - activeTC.expectedDistance) < 0.5 ? "✓ PASS" : "✗ FAIL"}
                  </span>
                </div>
                <div className="answer-key-row">
                  <span className="answer-key-label">Expected Score:</span>
                  <span className="answer-key-value">{activeTC.expectedScore}</span>
                  <span className={`answer-key-badge ${Math.abs(result.maxSatisfaction - activeTC.expectedScore) < 0.05 ? "pass" : "fail"}`}>
                    {Math.abs(result.maxSatisfaction - activeTC.expectedScore) < 0.05 ? "✓ PASS" : "✗ FAIL"}
                  </span>
                </div>
                <div className="answer-key-row">
                  <span className="answer-key-label">Got Route:</span>
                  <span className="answer-key-value">{result.bestRoute?.map((s) => s.name).join(" → ")}</span>
                </div>
              </div>
            )}

            <div className="route-sequence">
              <div className="route-sequence-title">Route Sequence</div>
              <div className="route-stops">
                {result.bestRoute?.map((stop, idx) => {
                  const isStart = idx === 0;
                  const isEnd = idx === result.bestRoute.length - 1;
                  const CATEGORY_CHIP_COLORS = {
                    Historical: "waypoint amber", Nature: "waypoint green", Food: "waypoint orange",
                  };
                  const chipClass = isStart ? "start" : isEnd ? "end" : (CATEGORY_CHIP_COLORS[stop.category] || "waypoint");
                  return (
                    <span key={idx} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <span className={`route-stop-chip ${chipClass}`} title={stop.category ? `${stop.category} · Score: ${stop.baseScore} → Effective: ${stop.effectiveScore ?? "—"}` : undefined}>
                        {stop.name}
                      </span>
                      {idx < result.bestRoute.length - 1 && <span className="route-arrow">→</span>}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Per-stop score breakdown table */}
            {result.bestRoute?.some(s => s.effectiveScore != null) && (
              <table className="passenger-table" style={{ marginTop: 10 }}>
                <thead>
                  <tr><th>Stop</th><th>Category</th><th>Cum. Dist</th><th>Eff. Score</th></tr>
                </thead>
                <tbody>
                  {result.bestRoute.map((stop, idx) => {
                    if (stop.effectiveScore == null) return null;
                    return (
                      <tr key={idx}>
                        <td>{stop.name}</td>
                        <td style={{ color: stop.category === "Historical" ? "#f59e0b" : stop.category === "Nature" ? "#22c55e" : stop.category === "Food" ? "#f97316" : "var(--text-muted)" }}>{stop.category}</td>
                        <td style={{ fontFamily: "monospace" }}>{stop.cumDistBefore} km</td>
                        <td style={{ color: "var(--accent-teal)", fontFamily: "monospace", fontWeight: 600 }}>{stop.effectiveScore}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

          </div>
        )}
      </div>
    </>
  );
}
