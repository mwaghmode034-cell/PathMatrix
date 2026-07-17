/**
 * Client-side distance utilities (mirrors server algorithms)
 */

export function euclideanDistance(a, b) {
  const dx = (a.x ?? a.lng ?? 0) - (b.x ?? b.lng ?? 0);
  const dy = (a.y ?? a.lat ?? 0) - (b.y ?? b.lat ?? 0);
  return Math.sqrt(dx * dx + dy * dy);
}

export function haversineDistance(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const v = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return R * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(1 - v));
}

export function formatDistance(d) {
  if (d === undefined || d === null) return "—";
  return d.toFixed(2);
}

export function formatSatisfaction(s) {
  if (s === undefined || s === null) return "—";
  return s.toFixed(3);
}
