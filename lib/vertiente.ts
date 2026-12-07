import type { Feature, FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon, Position } from "geojson";
import { VERTIENTES } from "./constants";
import { boundsOf, pointInGeometry } from "./geo";
import type { SubcuencaProps } from "./types";

/** Desembocadura de la bahía y de Puerto Marqués, para distinguir el drenaje costero. */
const BAHIA: Position = [-99.89, 16.85];
const PUERTO: Position = [-99.828, 16.796];

function nombreCuenca(feature: Feature) {
  const properties = (feature.properties ?? {}) as Record<string, unknown>;
  return String(properties.cuenca ?? "").toLowerCase();
}

function cobertura(
  feature: Feature<Polygon | MultiPolygon>,
  cuencas: Feature[],
) {
  const bounds = boundsOf(feature.geometry);
  if (!bounds) return null;
  const [[minX, minY], [maxX, maxY]] = bounds;
  const steps = 28;
  let dentro = 0;
  let sabana = 0;
  let coyuca = 0;
  for (let column = 0; column < steps; column += 1) {
    for (let row = 0; row < steps; row += 1) {
      const lon = minX + ((column + 0.5) / steps) * (maxX - minX);
      const lat = minY + ((row + 0.5) / steps) * (maxY - minY);
      if (!pointInGeometry(lon, lat, feature.geometry)) continue;
      dentro += 1;
      for (const cuenca of cuencas) {
        const geometry = cuenca.geometry;
        if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) continue;
        if (!pointInGeometry(lon, lat, geometry)) continue;
        const nombre = nombreCuenca(cuenca);
        if (nombre.includes("sabana")) sabana += 1;
        else if (nombre.includes("coyuca")) coyuca += 1;
        break;
      }
    }
  }
  if (dentro < 8) return null;
  return { dentro, sabana, coyuca };
}

function vertices(geometry: LineString | MultiLineString) {
  if (geometry.type === "LineString") return geometry.coordinates;
  return geometry.coordinates.flat();
}

function salidaMedia(
  feature: Feature<Polygon | MultiPolygon>,
  arroyos: Feature[],
): Position | null {
  let count = 0;
  let lon = 0;
  let lat = 0;
  for (const arroyo of arroyos) {
    const geometry = arroyo.geometry;
    if (!geometry || (geometry.type !== "LineString" && geometry.type !== "MultiLineString")) continue;
    const coords = vertices(geometry);
    if (coords.length < 2) continue;
    const mid = coords[Math.floor(coords.length / 2)];
    if (!pointInGeometry(mid[0], mid[1], feature.geometry)) continue;
    const properties = (arroyo.properties ?? {}) as Record<string, unknown>;
    const inicio = Number(properties.Cota_Ini_msnm);
    const fin = Number(properties.Cota_Fin_msnm);
    const bajo = Number.isFinite(inicio) && Number.isFinite(fin) && inicio < fin
      ? coords[0]
      : coords[coords.length - 1];
    count += 1;
    lon += bajo[0];
    lat += bajo[1];
  }
  if (count === 0) return null;
  return [lon / count, lat / count];
}

function metros(a: Position, b: Position) {
  const dx = (a[0] - b[0]) * 111320 * Math.cos((16.84 * Math.PI) / 180);
  const dy = (a[1] - b[1]) * 110940;
  return Math.hypot(dx, dy);
}

/**
 * El atributo Cuenca_Receptora a veces etiqueta como Sabana subcuencas que
 * caen en Laguna de Coyuca. Esas se reasignan según hacia dónde bajan sus arroyos.
 */
export function corregirVertientes(
  subcuencas: FeatureCollection<Polygon | MultiPolygon, SubcuencaProps>,
  cuencas: FeatureCollection,
  arroyos: FeatureCollection,
) {
  const polygons = cuencas.features.filter((feature) => {
    const type = feature.geometry?.type;
    return type === "Polygon" || type === "MultiPolygon";
  });
  if (polygons.length === 0) return;

  for (const feature of subcuencas.features) {
    if (feature.properties.vertiente !== VERTIENTES.sabana) continue;
    const share = cobertura(feature, polygons);
    if (!share) continue;
    const enCoyuca = share.coyuca / share.dentro >= 0.6;
    const enSabana = share.sabana / share.dentro >= 0.4;
    if (!enCoyuca || enSabana) continue;
    const salida = salidaMedia(feature, arroyos.features) ?? (
      feature.properties.centro_lon != null && feature.properties.centro_lat != null
        ? [feature.properties.centro_lon, feature.properties.centro_lat]
        : null
    );
    if (!salida) continue;
    const vertiente = metros(salida, BAHIA) <= metros(salida, PUERTO)
      ? VERTIENTES.bahia
      : VERTIENTES.litoral;
    const antes = feature.properties.vertiente;
    feature.properties.vertiente = vertiente;
    const pct = Math.round((share.coyuca / share.dentro) * 100);
    console.info(
      `[geoportal] ${feature.properties.clave} · vertiente ${antes} → ${vertiente} (${pct}% del área en Laguna de Coyuca, fuera de Río de la Sabana)`,
    );
  }
}
