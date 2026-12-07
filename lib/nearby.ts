import type { FeatureCollection, LineString, MultiLineString, Position } from "geojson";
import type { Cercania } from "./types";

const METERS_PER_DEG_LAT = 110940;

export function cercaniasDeLineas(
  collection: FeatureCollection,
  lng: number,
  lat: number,
  limit = 3,
): Cercania[] {
  const ranked: Cercania[] = [];
  for (const feature of collection.features) {
    const geometry = feature.geometry;
    if (!geometry || (geometry.type !== "LineString" && geometry.type !== "MultiLineString")) continue;
    const distance = distanceToLine(lng, lat, geometry);
    if (!Number.isFinite(distance)) continue;
    const properties = (feature.properties ?? {}) as Record<string, unknown>;
    const id = text(properties, ["clave", "ID_Tramo", "id", "fid"]) || "Tramo";
    const jerarquia = text(properties, ["jerarquia", "Jerarquia"]);
    const longitud = numberOf(properties, ["longitud_m", "Longitud_m"]);
    const pendiente = numberOf(properties, ["pendiente_pct", "Pendiente_pct"]);
    const parts = [
      jerarquia,
      longitud == null ? "" : `${Math.round(longitud)} m`,
      pendiente == null ? "" : `pendiente ${pendiente}%`,
    ].filter(Boolean);
    ranked.push({
      id,
      titulo: id,
      detalle: parts.join(" · "),
      distancia_m: Math.round(distance),
    });
  }
  ranked.sort((a, b) => a.distancia_m - b.distancia_m);
  return ranked.slice(0, limit);
}

function text(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function numberOf(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

function distanceToLine(lng: number, lat: number, geometry: LineString | MultiLineString) {
  const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
  let best = Infinity;
  for (const line of lines) {
    for (let index = 1; index < line.length; index += 1) {
      const distance = distanceToSegment(lng, lat, line[index - 1], line[index]);
      if (distance < best) best = distance;
    }
  }
  return best;
}

function distanceToSegment(lng: number, lat: number, start: Position, end: Position) {
  const metersLon = 111320 * Math.cos((lat * Math.PI) / 180);
  const x = lng * metersLon;
  const y = lat * METERS_PER_DEG_LAT;
  const x1 = start[0] * metersLon;
  const y1 = start[1] * METERS_PER_DEG_LAT;
  const x2 = end[0] * metersLon;
  const y2 = end[1] * METERS_PER_DEG_LAT;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length2 = dx * dx + dy * dy;
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / length2));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  return Math.hypot(x - px, y - py);
}

export function etiquetaDistancia(meters: number) {
  if (meters < 1000) return `${meters.toLocaleString("es-MX")} m`;
  return `${(meters / 1000).toLocaleString("es-MX", { maximumFractionDigits: 1 })} km`;
}
