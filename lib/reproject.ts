import type { FeatureCollection, Geometry, Position } from "geojson";

const A = 6378137;
const F = 1 / 298.257223563;
const K0 = 0.9996;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const E1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));

/** Convierte un punto UTM zona 14 norte (EPSG:32614) a longitud y latitud WGS84. */
export function utm14ToWgs84([x, y, z]: Position): Position {
  const [lon, lat] = utm32614ToWgs84(x, y);
  return z !== undefined ? [lon, lat, z] : [lon, lat];
}

export function utm32614ToWgs84(easting: number, northing: number): [number, number] {
  const x = easting - 500000;
  const y = northing;
  const lon0 = -99 * (Math.PI / 180);
  const meridional = y / K0;
  const mu = meridional / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 * E2 * E2) / 256));
  const phi1 = mu
    + ((3 * E1) / 2 - (27 * E1 ** 3) / 32) * Math.sin(2 * mu)
    + ((21 * E1 ** 2) / 16 - (55 * E1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * E1 ** 3) / 96) * Math.sin(6 * mu)
    + ((1097 * E1 ** 4) / 512) * Math.sin(8 * mu);
  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = sin1 / cos1;
  const n1 = A / Math.sqrt(1 - E2 * sin1 * sin1);
  const t1 = tan1 * tan1;
  const c1 = EP2 * cos1 * cos1;
  const r1 = (A * (1 - E2)) / (1 - E2 * sin1 * sin1) ** 1.5;
  const d = x / (n1 * K0);
  const lat = phi1 - (n1 * tan1 / r1) * (
    (d * d) / 2
    - (5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * EP2) * d ** 4 / 24
    + (61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * EP2 - 3 * c1 * c1) * d ** 6 / 720
  );
  const lon = lon0 + (
    d
    - (1 + 2 * t1 + c1) * d ** 3 / 6
    + (5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * EP2 + 24 * t1 * t1) * d ** 5 / 120
  ) / cos1;
  return [round6((lon * 180) / Math.PI), round6((lat * 180) / Math.PI)];
}

function round6(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

function crsCode(collection: FeatureCollection): number | null {
  const crs = (collection as FeatureCollection & { crs?: { properties?: { name?: string } } }).crs;
  const name = crs?.properties?.name;
  if (!name) return null;
  const match = name.match(/EPSG:{1,2}(\d+)/i);
  return match ? Number(match[1]) : null;
}

function projectGeometry(geometry: Geometry): Geometry {
  if (geometry.type === "GeometryCollection") {
    return {
      type: "GeometryCollection",
      geometries: geometry.geometries.map((child) => projectGeometry(child)),
    };
  }
  return {
    ...geometry,
    coordinates: mapPositions(geometry.coordinates),
  } as Geometry;
}

function mapPositions(node: unknown): unknown {
  if (!Array.isArray(node)) return node;
  if (typeof node[0] === "number" && typeof node[1] === "number") {
    const z = typeof node[2] === "number" ? node[2] : undefined;
    if (Math.abs(node[0]) > 180 || Math.abs(node[1]) > 90) {
      return utm14ToWgs84([node[0], node[1], ...(z === undefined ? [] : [z])]);
    }
    return z === undefined ? [node[0], node[1]] : [node[0], node[1], z];
  }
  return node.map((child) => mapPositions(child));
}

export function reportWgs84(name: string, collection: FeatureCollection) {
  let valid = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const feature of collection.features) {
    if (!feature.geometry) continue;
    let vertices = 0;
    let rejected = false;
    visitPositions(geometryNode(feature.geometry), (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 180 || Math.abs(y) > 90) {
        rejected = true;
        return;
      }
      vertices += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    });
    if (vertices > 0 && !rejected) valid += 1;
  }

  const bbox = valid
    ? [round6(minX), round6(minY), round6(maxX), round6(maxY)]
    : null;
  console.info(
    `[geoportal] ${name} · ${valid} features válidas / ${collection.features.length} · bbox ${bbox ? `[${bbox.join(", ")}]` : "sin extensión"}`,
  );
}

function geometryNode(geometry: Geometry): unknown {
  return geometry.type === "GeometryCollection" ? geometry.geometries : geometry.coordinates;
}

function visitPositions(node: unknown, visit: (x: number, y: number) => void) {
  if (!Array.isArray(node)) return;
  if (typeof node[0] === "number" && typeof node[1] === "number") {
    visit(node[0], node[1]);
    return;
  }
  for (const child of node) visitPositions(child, visit);
}

export function reprojectToWgs84<T extends FeatureCollection>(collection: T): T {
  const code = crsCode(collection);
  if (code != null && code !== 4326 && code !== 4269 && code !== 32614) {
    throw new Error(
      `Sistema de coordenadas no soportado (EPSG:${code}). Se esperaba EPSG:4326 o EPSG:32614.`,
    );
  }
  const features = collection.features.map((feature) => {
    if (!feature.geometry) return feature;
    return { ...feature, geometry: projectGeometry(feature.geometry) };
  });
  return stripCrs({ ...collection, features });
}

function stripCrs<T extends FeatureCollection>(collection: T): T {
  const copy = { ...collection };
  delete (copy as { crs?: unknown }).crs;
  return copy;
}
