import type { MultiPolygon, Polygon, Position } from "geojson";

export function pointInRing(lon: number, lat: number, ring: Position[]) {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const xi = ring[index][0];
    const yi = ring[index][1];
    const xj = ring[previous][0];
    const yj = ring[previous][1];
    const crosses = yi > lat !== yj > lat;
    if (!crosses) continue;
    const x = ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (lon < x) inside = !inside;
  }
  return inside;
}

export function pointInGeometry(lon: number, lat: number, geometry: Polygon | MultiPolygon) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polygons) {
    if (!rings[0] || !pointInRing(lon, lat, rings[0])) continue;
    let inHole = false;
    for (let hole = 1; hole < rings.length; hole += 1) {
      if (pointInRing(lon, lat, rings[hole])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

export function ringCentroid(ring: Position[]) {
  const points = ring.length > 1 ? ring.slice(0, -1) : ring;
  if (points.length === 0) return null;
  let lon = 0;
  let lat = 0;
  for (const [x, y] of points) {
    lon += x;
    lat += y;
  }
  return { lon: lon / points.length, lat: lat / points.length };
}

export function centroidOf(geometry: Polygon | MultiPolygon) {
  const ring = geometry.type === "Polygon" ? geometry.coordinates[0] : geometry.coordinates[0]?.[0];
  if (!ring) return null;
  return ringCentroid(ring);
}

export function areaHa(geometry: Polygon | MultiPolygon) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let squareMeters = 0;
  for (const rings of polygons) {
    if (!rings[0]) continue;
    squareMeters += Math.abs(ringAreaM2(rings[0]));
    for (let hole = 1; hole < rings.length; hole += 1) {
      squareMeters -= Math.abs(ringAreaM2(rings[hole]));
    }
  }
  return Math.max(0, squareMeters) / 10000;
}

function ringAreaM2(ring: Position[]) {
  if (ring.length < 4) return 0;
  const lat0 = (ring[0][1] * Math.PI) / 180;
  const metersLon = 111320 * Math.cos(lat0);
  const metersLat = 110940;
  let sum = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    const x1 = ring[index][0] * metersLon;
    const y1 = ring[index][1] * metersLat;
    const x2 = ring[index + 1][0] * metersLon;
    const y2 = ring[index + 1][1] * metersLat;
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

export function boundsOf(geometry: Polygon | MultiPolygon): [[number, number], [number, number]] | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polygons) {
    for (const ring of rings) {
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!Number.isFinite(minX)) return null;
  return [
    [minX, minY],
    [maxX, maxY],
  ];
}
