import { useEffect, useRef, useState, useCallback } from "react";
import { mappls } from "mappls-web-maps";

// Token loaded from client/.env  (VITE_MAPPLS_TOKEN=...)
const MAPPLS_TOKEN = import.meta.env.VITE_MAPPLS_TOKEN || "";


const mapplsObj = new mappls();

const INDIA_CENTER = [23.5, 82.0];
const INDIA_ZOOM = 4.8;

const CATEGORY_COLORS = {
  Historical: "#f59e0b",
  Nature: "#22c55e",
  Food: "#f97316",
  default: "#94a3b8",
};
const STOP_COLORS = {
  waypoint: "#94a3b8",
  pickup: "#3b82f6",
  drop: "#f43f5e",
  start: "#00d4aa",
  end: "#a855f7",
};

// ── Graph Visualization (canvas-based, unchanged) ────────────────────────────
function computeGraphLayout(nodeNames, distanceMatrix, width, height) {
  const n = nodeNames.length;
  if (n === 0) return [];
  const cx = width / 2, cy = height / 2;
  const radius = Math.min(width, height) * 0.35;
  const positions = nodeNames.map((_, i) => ({
    x: cx + radius * Math.cos((2 * Math.PI * i) / n - Math.PI / 2),
    y: cy + radius * Math.sin((2 * Math.PI * i) / n - Math.PI / 2),
  }));
  const idealLen = radius * 0.6;
  for (let iter = 0; iter < 80; iter++) {
    const forces = positions.map(() => ({ fx: 0, fy: 0 }));
    const temp = 0.2 * (1 - iter / 80);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = positions[j].x - positions[i].x;
        const dy = positions[j].y - positions[i].y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
        const repulse = (idealLen * idealLen) / dist;
        const fx = (dx / dist) * repulse * temp;
        const fy = (dy / dist) * repulse * temp;
        forces[i].fx -= fx; forces[i].fy -= fy;
        forces[j].fx += fx; forces[j].fy += fy;
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const nameA = nodeNames[i], nameB = nodeNames[j];
        const edgeWeight = distanceMatrix?.[nameA]?.[nameB];
        if (edgeWeight == null || edgeWeight === 0) continue;
        const dx = positions[j].x - positions[i].x;
        const dy = positions[j].y - positions[i].y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
        const attraction = ((dist - idealLen) / dist) * temp * 0.5;
        const fx = dx * attraction, fy = dy * attraction;
        forces[i].fx += fx; forces[i].fy += fy;
        forces[j].fx -= fx; forces[j].fy -= fy;
      }
    }
    const pad = 60;
    for (let i = 0; i < n; i++) {
      positions[i].x = Math.max(pad, Math.min(width - pad, positions[i].x + forces[i].fx));
      positions[i].y = Math.max(pad, Math.min(height - pad, positions[i].y + forces[i].fy));
    }
  }
  return positions;
}

function GraphVisualization({ mode, sightseeingResult, rideState, distanceMatrix }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [dims, setDims] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) setDims({ width, height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const routeData = (() => {
    if (mode === "sightseeing" && sightseeingResult?.bestRoute) {
      return { route: sightseeingResult.bestRoute, routeNames: sightseeingResult.bestRoute.map((s) => s.name), matrix: sightseeingResult.distanceMatrix || distanceMatrix };
    }
    if (mode === "ridesharing" && rideState?.route) {
      return { route: rideState.route, routeNames: rideState.route.map((s) => s.name || s.label), matrix: rideState.distanceMatrix || distanceMatrix };
    }
    return { route: [], routeNames: [], matrix: distanceMatrix };
  })();

  const matrix = routeData.matrix;
  const nodeNames = matrix ? Object.keys(matrix) : [];
  const nodePositions = nodeNames.length ? computeGraphLayout(nodeNames, matrix, dims.width, dims.height) : [];
  const routeIndices = routeData.routeNames.map((name) => nodeNames.indexOf(name)).filter((i) => i >= 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || nodeNames.length === 0) return;
    const ctx = canvas.getContext("2d");
    const { width, height } = dims;
    canvas.width = width * 2; canvas.height = height * 2;
    ctx.scale(2, 2);
    ctx.clearRect(0, 0, width, height);
    if (!matrix) return;

    ctx.lineWidth = 1; ctx.strokeStyle = "rgba(148,163,184,0.12)";
    for (let i = 0; i < nodeNames.length; i++) {
      for (let j = i + 1; j < nodeNames.length; j++) {
        const dist = matrix[nodeNames[i]]?.[nodeNames[j]];
        if (dist == null || dist === 0) continue;
        const p1 = nodePositions[i], p2 = nodePositions[j];
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
        ctx.font = "10px Inter,sans-serif"; ctx.fillStyle = "rgba(148,163,184,0.4)";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(dist), mx, my);
      }
    }

    if (routeIndices.length >= 2) {
      const routeColor = mode === "sightseeing" ? "#00d4aa" : "#a855f7";
      ctx.lineWidth = 3.5; ctx.strokeStyle = routeColor;
      ctx.shadowColor = routeColor; ctx.shadowBlur = 12;
      ctx.beginPath();
      const first = nodePositions[routeIndices[0]];
      ctx.moveTo(first.x, first.y);
      for (let k = 1; k < routeIndices.length; k++) { const p = nodePositions[routeIndices[k]]; ctx.lineTo(p.x, p.y); }
      ctx.stroke(); ctx.shadowBlur = 0;

      for (let k = 0; k < routeIndices.length - 1; k++) {
        const from = nodePositions[routeIndices[k]], to = nodePositions[routeIndices[k + 1]];
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        const arrowLen = 12, mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
        ctx.fillStyle = routeColor; ctx.beginPath();
        ctx.moveTo(mx + arrowLen * Math.cos(angle), my + arrowLen * Math.sin(angle));
        ctx.lineTo(mx + arrowLen * 0.5 * Math.cos(angle + 2.4), my + arrowLen * 0.5 * Math.sin(angle + 2.4));
        ctx.lineTo(mx + arrowLen * 0.5 * Math.cos(angle - 2.4), my + arrowLen * 0.5 * Math.sin(angle - 2.4));
        ctx.closePath(); ctx.fill();
      }

      ctx.font = "bold 11px Inter,sans-serif";
      for (let k = 0; k < routeIndices.length - 1; k++) {
        const from = nodePositions[routeIndices[k]], to = nodePositions[routeIndices[k + 1]];
        const nameA = nodeNames[routeIndices[k]], nameB = nodeNames[routeIndices[k + 1]];
        const dist = matrix[nameA]?.[nameB] ?? matrix[nameB]?.[nameA] ?? "";
        const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        const offsetX = 14 * Math.cos(angle + Math.PI / 2), offsetY = 14 * Math.sin(angle + Math.PI / 2);
        ctx.fillStyle = routeColor; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(dist), mx + offsetX, my + offsetY);
      }
    }

    for (let i = 0; i < nodeNames.length; i++) {
      const p = nodePositions[i], name = nodeNames[i];
      const isOnRoute = routeIndices.includes(i);
      const routeIdx = routeIndices.indexOf(i);
      const isStart = routeIdx === 0, isEnd = routeIdx === routeIndices.length - 1;
      let color = "rgba(148,163,184,0.5)", radius = 16;
      if (isOnRoute) {
        if (mode === "sightseeing") {
          const stop = routeData.route[routeIdx];
          if (isStart) color = STOP_COLORS.start;
          else if (isEnd) color = STOP_COLORS.end;
          else color = CATEGORY_COLORS[stop?.category] || CATEGORY_COLORS.default;
        } else {
          const stop = routeData.route[routeIdx];
          if (stop?.type === "pickup") color = STOP_COLORS.pickup;
          else if (stop?.type === "drop") color = STOP_COLORS.drop;
          else if (isStart) color = STOP_COLORS.start;
          else if (isEnd) color = STOP_COLORS.end;
          else color = STOP_COLORS.waypoint;
        }
        radius = isStart || isEnd ? 22 : 18;
      }
      if (isOnRoute) { ctx.beginPath(); ctx.arc(p.x, p.y, radius + 4, 0, Math.PI * 2); ctx.fillStyle = color + "22"; ctx.fill(); }
      ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isOnRoute ? color : "rgba(30,41,59,0.9)"; ctx.fill();
      ctx.lineWidth = isOnRoute ? 3 : 1.5; ctx.strokeStyle = color; ctx.stroke();
      ctx.font = `${isOnRoute ? "bold " : ""}${isOnRoute ? 12 : 11}px Inter,sans-serif`;
      ctx.fillStyle = isOnRoute ? "#fff" : "rgba(148,163,184,0.8)";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const displayName = name.length > 10 ? name.slice(0, 9) + "…" : name;
      ctx.fillText(displayName, p.x, p.y);
      if (isOnRoute && routeIndices.length > 1) {
        const badgeX = p.x + radius * 0.7, badgeY = p.y - radius * 0.7;
        ctx.beginPath(); ctx.arc(badgeX, badgeY, 9, 0, Math.PI * 2);
        ctx.fillStyle = "#0f172a"; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.stroke();
        ctx.font = "bold 9px Inter,sans-serif"; ctx.fillStyle = color;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(routeIdx + 1), badgeX, badgeY);
      }
    }
  }, [nodeNames, nodePositions, routeIndices, dims, mode, routeData]);

  if (!matrix) {
    return (
      <div className="graph-empty-state" ref={containerRef}>
        <div className="empty-state-icon">{mode === "sightseeing" ? "◈" : "⬡"}</div>
        <div className="empty-state-text">
          {mode === "sightseeing" ? "Load a test case and click Optimize to see the graph" : "Load a test case and initialize a ride session"}
        </div>
      </div>
    );
  }

  return (
    <div className="graph-viz-container" ref={containerRef}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
      <div className="map-legend" style={{ zIndex: 10 }}>
        <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Graph Legend</div>
        {mode === "sightseeing" ? (
          <>{[{ color: "#00d4aa", label: "Start" }, { color: "#a855f7", label: "End" }, { color: "#f59e0b", label: "Historical" }, { color: "#22c55e", label: "Nature" }, { color: "#f97316", label: "Food" }].map(({ color, label }) => (<div key={label} className="legend-item"><div className="legend-dot" style={{ background: color }} /><span>{label}</span></div>))}</>
        ) : (
          <>{[{ color: "#00d4aa", label: "Source" }, { color: "#a855f7", label: "Destination" }, { color: "#3b82f6", label: "Pickup" }, { color: "#f43f5e", label: "Drop-off" }].map(({ color, label }) => (<div key={label} className="legend-item"><div className="legend-dot" style={{ background: color }} /><span>{label}</span></div>))}</>
        )}
        <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid rgba(255,255,255,0.08)", fontSize: 9, color: "var(--text-muted)" }}>Distance Matrix Mode</div>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN MapView — uses Mappls SDK (official GoI-compliant map)
// ═════════════════════════════════════════════════════════════════════════════
export default function MapView({ mode, sightseeingResult, rideState, pickingFor, onPick }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const polylinesRef = useRef([]);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [tokenMissing] = useState(!MAPPLS_TOKEN);
  const mapInitializedRef = useRef(false); // guard against double-init
  const pickingForRef = useRef(pickingFor);
  const onPickRef = useRef(onPick);

  useEffect(() => { pickingForRef.current = pickingFor; }, [pickingFor]);
  useEffect(() => { onPickRef.current = onPick; }, [onPick]);

  const isMatrixMode =
    (mode === "sightseeing" && sightseeingResult?.matrixMode) ||
    (mode === "ridesharing" && rideState?.matrixMode);

  const distanceMatrix =
    (mode === "sightseeing" ? sightseeingResult?.distanceMatrix : rideState?.distanceMatrix) || null;

  // ── Initialize Mappls map (runs ONCE) ──
  useEffect(() => {
    if (tokenMissing || isMatrixMode || mapInitializedRef.current) return;
    mapInitializedRef.current = true;

    const loadObj = {
      map: true,
      version: "3.0",
      libraries: [""],
      plugins: [""],
      style: "dark-classic",  // dark theme to match app UI
    };

    mapplsObj.initialize(MAPPLS_TOKEN, loadObj, () => {
      if (!mapContainerRef.current || mapRef.current) return;

      const map = mapplsObj.Map({
        id: "mappls-map-container",
        properties: {
          center: INDIA_CENTER,
          zoom: INDIA_ZOOM,
          zoomControl: true,
          location: false,
        },
      });

      map.on("load", () => {
        mapRef.current = map;
        setMapLoaded(true);
      });

      // Click handler for pick mode — reads from ref so no stale closure
      map.on("click", async (e) => {
        if (!pickingForRef.current) return;
        const lat = e.lngLat?.lat ?? e.latlng?.lat;
        const lng = e.lngLat?.lng ?? e.latlng?.lng;
        if (!lat || !lng) return;
        let name = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=en`);
          const d = await r.json();
          const parts = [d.address?.road, d.address?.suburb, d.address?.village, d.address?.town, d.address?.city, d.address?.state].filter(Boolean);
          name = parts.slice(0, 2).join(", ") || name;
        } catch { /* use coords fallback */ }
        window._pickCounter = (window._pickCounter || 0) + 1;
        name = `${name} #${window._pickCounter}`;
        onPickRef.current?.(lat, lng, name);
      });
    });

    // No cleanup — Mappls map should persist for the app lifetime
  }, [tokenMissing, isMatrixMode]);


  // ── Update cursor in pick mode ──
  useEffect(() => {
    if (!mapRef.current) return;
    try {
      mapRef.current.getCanvas().style.cursor = pickingFor ? "crosshair" : "";
    } catch { }
  }, [pickingFor]);

  // ── Draw route on map whenever result changes ──
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    const map = mapRef.current;

    // Clear previous layers properly
    markersRef.current.forEach((m) => {
      try { if (m.remove) m.remove(); else if (map.removeLayer) map.removeLayer(m); } catch { }
    });
    polylinesRef.current.forEach((p) => {
      try { if (p.remove) p.remove(); else if (map.removeLayer) map.removeLayer(p); } catch { }
    });
    markersRef.current = [];
    polylinesRef.current = [];

    const sgStops = (sightseeingResult?.bestRoute ?? []).filter((s) => s.lat != null);
    const rideStops = (rideState?.route ?? []).filter((s) => s.lat != null);
    const stops = mode === "sightseeing" ? sgStops : rideStops;

    if (stops.length < 2) return;

    const latlngs = stops.map((s) => [Number(s.lat), Number(s.lng)]);
    const color = mode === "sightseeing" ? "#00d4aa" : "#a855f7";

    // Draw polyline with dashed style
    try {
      const poly = mapplsObj.Polyline({
        map,
        path: latlngs.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: color,
        strokeOpacity: 1.0,
        strokeWeight: 4,
        dashArray: "8, 8" // Standard leaflet dashed style
      });
      polylinesRef.current.push(poly);
    } catch { }

    // Draw markers
    stops.forEach((stop, idx) => {
      const isStart = idx === 0, isEnd = idx === stops.length - 1;
      let markerColor;
      if (mode === "sightseeing") {
        markerColor = isStart ? STOP_COLORS.start : isEnd ? STOP_COLORS.end : CATEGORY_COLORS[stop.category] || CATEGORY_COLORS.default;
      } else {
        markerColor = STOP_COLORS[stop.type] || (isStart ? STOP_COLORS.start : isEnd ? STOP_COLORS.end : STOP_COLORS.waypoint);
      }
      // HTML marker for better compatibility with Mappls v3
      const htmlContent = `<div style="background:${markerColor}; color:#fff; border: 2.5px solid #fff; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; font-family: Inter, sans-serif; font-weight: bold; font-size: 13px; box-shadow: 0 3px 6px rgba(0,0,0,0.4); text-shadow: 0 1px 2px rgba(0,0,0,0.3); z-index: ${isStart || isEnd ? 100 : 50}; position: relative; margin-top: -14px; margin-left: -14px;">${idx + 1}</div>`;

      try {
        const marker = mapplsObj.Marker({
          map,
          position: { lat: Number(stop.lat), lng: Number(stop.lng) },
          popupHtml: `<div style="font-family:Inter,sans-serif;min-width:120px;padding:4px"><b style="font-size:14px">${stop.name || stop.label || "Stop"}</b>${stop.category ? `<br/><span style="font-size:12px;color:#666">${stop.category}</span>` : ""}${stop.type ? `<br/><span style="font-size:12px;color:#666;text-transform:capitalize">${stop.type}</span>` : ""}</div>`,
          html: htmlContent, // custom HTML
          width: 28,
          height: 28,
          offset: [0, 0]
        });
        markersRef.current.push(marker);
      } catch (err) {
        console.error("Marker render error:", err);
      }
    });

    // Auto-zoom to fit the full route with padding
    try {
      const lats = latlngs.map(([lat]) => lat);
      const lngs = latlngs.map(([, lng]) => lng);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);
      
      // Mappls v3 (Mapbox GL JS based) expects bounds as [[minLng, minLat], [maxLng, maxLat]]
      const bounds = [
        [minLng, minLat], // SouthWest (Lng, Lat)
        [maxLng, maxLat]  // NorthEast (Lng, Lat)
      ];
      
      if (map.fitBounds) {
        // Use pixel padding (50px) for accurate zoom
        map.fitBounds(bounds, { padding: 50, maxZoom: 14 });
      } else if (map.setBounds) {
        // Fallback
        map.setBounds({ north: maxLat + 0.05, south: minLat - 0.05, east: maxLng + 0.05, west: minLng - 0.05 });
      }
    } catch (err) {
      console.error("Zoom fit bounds error:", err);
    }
  }, [mapLoaded, sightseeingResult, rideState, mode]);


  // ── Graph mode ──
  if (isMatrixMode) {
    return (
      <div className="map-container" style={{ position: "relative" }}>
        <GraphVisualization mode={mode} sightseeingResult={sightseeingResult} rideState={rideState} distanceMatrix={distanceMatrix} />
      </div>
    );
  }

  // ── Token missing fallback ──
  if (tokenMissing) {
    return (
      <div className="map-container" style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", padding: "40px 32px", background: "var(--bg-card)", borderRadius: 16, border: "1px solid var(--border-subtle)", maxWidth: 420 }}>
          <div style={{ fontSize: 36, marginBottom: 16, opacity: 0.6 }}>◈</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>Mappls Access Token Required</div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20, lineHeight: 1.6 }}>
            To display India's official GoI-compliant map, a free Mappls token is required.
          </div>
          <div style={{ background: "var(--bg-base)", borderRadius: 10, padding: "14px 16px", textAlign: "left", fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.8, fontFamily: "monospace" }}>
            1. Go to <b style={{ color: "var(--accent-teal)" }}>auth.mappls.com/console</b><br />
            2. Sign Up → Create App<br />
            3. Copy your <b style={{ color: "var(--accent-teal)" }}>Access Token</b><br />
            4. Paste into <b>MapView.jsx</b> line 12:<br />
            <span style={{ color: "var(--accent-teal)" }}>const MAPPLS_TOKEN = "paste-here"</span>
          </div>
        </div>
      </div>
    );
  }

  // ── Mappls map rendering ──
  const sgPositions = (sightseeingResult?.bestRoute ?? []).filter((s) => s.lat != null);
  const ridePositions = (rideState?.route ?? []).filter((s) => s.lat != null);
  const hasRoute = (mode === "sightseeing" ? sgPositions : ridePositions).length >= 2;
  const isPickMode = !!pickingFor;

  return (
    <div className="map-container" style={{ position: "relative" }}>
      {/* The Mappls SDK renders into this div by id */}
      <div
        id="mappls-map-container"
        ref={mapContainerRef}
        style={{ width: "100%", height: "100%" }}
      />

      {/* Pick mode banner */}
      {isPickMode && (
        <div style={{
          position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)",
          zIndex: 1200, background: "rgba(0,212,170,0.95)", color: "#080c14",
          padding: "10px 22px", borderRadius: 24, fontWeight: 700, fontSize: 14,
          fontFamily: "Inter, sans-serif", boxShadow: "0 4px 24px rgba(0,212,170,0.4)",
          display: "flex", alignItems: "center", gap: 10, pointerEvents: "none",
        }}>
          Click on map to set &nbsp;<b>{pickingFor}</b>
        </div>
      )}

      {/* Legend */}
      {hasRoute && !isPickMode && (
        <div className="map-legend" style={{ zIndex: 9999, bottom: 24, left: 24 }}>
          {mode === "sightseeing" ? (
            <>
              <div style={{ fontSize: 11, color: "var(--text-primary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Map Legend</div>
              {[{ color: "#00d4aa", label: "Start" }, { color: "#a855f7", label: "End" }, { color: "#f59e0b", label: "Historical" }, { color: "#22c55e", label: "Nature" }, { color: "#f97316", label: "Food" }].map(({ color, label }) => (
                <div key={label} className="legend-item"><div className="legend-dot" style={{ background: color, border: "1px solid rgba(255,255,255,0.4)" }} /><span>{label}</span></div>
              ))}
            </>
          ) : (
            <>
              <div style={{ fontSize: 11, color: "var(--text-primary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Map Legend</div>
              {[{ color: "#94a3b8", label: "Source / Dest" }, { color: "#3b82f6", label: "Pickup" }, { color: "#f43f5e", label: "Drop-off" }].map(({ color, label }) => (
                <div key={label} className="legend-item"><div className="legend-dot" style={{ background: color, border: "1px solid rgba(255,255,255,0.4)" }} /><span>{label}</span></div>
              ))}
            </>
          )}
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid rgba(255,255,255,0.1)", fontSize: 9, color: "var(--text-muted)" }}>
            Map: © Mappls / MapMyIndia
          </div>
        </div>
      )}

      {/* Empty state */}
      {!hasRoute && !isPickMode && (
        <div className="empty-state">
          <div className="empty-state-icon">{mode === "sightseeing" ? "◈" : "⬡"}</div>
          <div className="empty-state-text">
            {mode === "sightseeing" ? "Pick locations on the map, then click Optimize" : "Initialize a ride session to see the live route"}
          </div>
        </div>
      )}

      {/* ESC hint */}
      {isPickMode && (
        <div style={{
          position: "absolute", bottom: 16, right: 16, zIndex: 1200,
          background: "rgba(8,12,20,0.85)", backdropFilter: "blur(8px)",
          border: "1px solid var(--border-subtle)", borderRadius: 8,
          padding: "8px 14px", fontSize: 12, color: "var(--text-muted)",
          fontFamily: "Inter, sans-serif", pointerEvents: "none",
        }}>
          Press <kbd style={{ background: "var(--bg-card)", padding: "2px 6px", borderRadius: 4, color: "var(--text-secondary)" }}>Esc</kbd> to cancel
        </div>
      )}
    </div>
  );
}
