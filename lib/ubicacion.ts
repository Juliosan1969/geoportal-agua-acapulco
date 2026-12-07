import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { buildReportUrl } from "./constants";
import { areaHa } from "./geo";
import type { DistritoFicha } from "./types";

export interface UbicacionDetectada {
  lat: number;
  lng: number;
  subcuenca: string;
  distrito: string;
  clave: string | null;
  urlReporte: string;
}

const SUBCUENCA_POR_CONFIRMAR = "Subcuenca por confirmar";
const DISTRITO_POR_CONFIRMAR = "Distrito por confirmar";

function recordOf(properties: Feature["properties"] | undefined) {
  if (properties && typeof properties === "object") return properties as Record<string, unknown>;
  return {};
}

function text(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function etiquetaSubcuenca(record: Record<string, unknown>) {
  const clave = text(record, ["clave", "CLAVE", "id", "ID"]);
  const nombre = text(record, ["nombre", "NOMBRE", "subcuenca", "SUBCUENCA", "nom_sub"]);
  const parts = [clave, nombre].filter((part, index, list) => part && list.indexOf(part) === index);
  return parts.join(" - ") || "Subcuenca detectada";
}

function etiquetaDistrito(record: Record<string, unknown>) {
  return text(record, [
    "dma",
    "DMA",
    "distrito",
    "DISTRITO",
    "ID_DMA",
    "nombre",
    "NOMBRE",
    "id",
    "clave",
  ]) || "DMA detectado";
}

async function poligonoEn(
  lng: number,
  lat: number,
  collection: FeatureCollection,
) {
  const turf = await import("@turf/turf");
  const point = turf.point([lng, lat]);
  for (const feature of collection.features) {
    const geometry = feature.geometry;
    if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) continue;
    try {
      if (turf.booleanPointInPolygon(point, feature as Feature<Polygon | MultiPolygon>)) return feature;
    } catch {
      // Una geometría inválida no detiene la consulta del resto.
    }
  }
  return null;
}

export async function detectarSubcuencaYDistrito(
  lng: number,
  lat: number,
  subcuencasFc: FeatureCollection,
  distritosFc: FeatureCollection,
  distritosRespaldo?: FeatureCollection,
): Promise<UbicacionDetectada> {
  const subcuencaFeature = await poligonoEn(lng, lat, subcuencasFc);
  const subRecord = recordOf(subcuencaFeature?.properties);
  const subcuenca = subcuencaFeature ? etiquetaSubcuenca(subRecord) : SUBCUENCA_POR_CONFIRMAR;
  const clave = subcuencaFeature ? text(subRecord, ["clave", "CLAVE", "id", "ID"]) || null : null;

  let distritoFeature = distritosFc.features.length
    ? await poligonoEn(lng, lat, distritosFc)
    : null;
  if (!distritoFeature && distritosRespaldo?.features.length) {
    distritoFeature = await poligonoEn(lng, lat, distritosRespaldo);
  }
  const distrito = distritoFeature
    ? etiquetaDistrito(recordOf(distritoFeature.properties))
    : DISTRITO_POR_CONFIRMAR;

  return {
    lat,
    lng,
    subcuenca,
    distrito,
    clave,
    urlReporte: buildReportUrl(lat, lng, subcuenca, distrito),
  };
}

function numero(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

export async function fichaDeDistrito(
  lng: number,
  lat: number,
  distritosFc: FeatureCollection,
  distritosRespaldo?: FeatureCollection,
): Promise<DistritoFicha | null> {
  let feature = distritosFc.features.length ? await poligonoEn(lng, lat, distritosFc) : null;
  if (!feature && distritosRespaldo?.features.length) {
    feature = await poligonoEn(lng, lat, distritosRespaldo);
  }
  if (!feature?.geometry || (feature.geometry.type !== "Polygon" && feature.geometry.type !== "MultiPolygon")) {
    return null;
  }
  const record = recordOf(feature.properties);
  const area = numero(record, ["area_ha", "Area_DMA_ha"]) ?? Math.round(areaHa(feature.geometry) * 100) / 100;
  return {
    clave: etiquetaDistrito(record),
    poblacion: numero(record, ["poblacion", "POBTOT_DMA"]),
    viviendas: numero(record, ["viviendas", "TVIVPARHAB_DMA"]),
    area_ha: area,
    caudal_ls: numero(record, ["caudal_ls", "Q_Demanda_Media_Ls", "Q_Medio_Sanitario_Ls", "Q_Sanitario_100pct_Ls"]),
  };
}
