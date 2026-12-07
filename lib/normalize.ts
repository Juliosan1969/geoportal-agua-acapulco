import type { Feature, FeatureCollection, GeoJsonProperties, MultiPolygon, Polygon } from "geojson";
import { VERTIENTES } from "./constants";
import { areaHa, centroidOf } from "./geo";
import type { SubcuencaFeature, SubcuencaProps } from "./types";

function recordOf(properties: GeoJsonProperties): Record<string, unknown> {
  if (properties && typeof properties === "object") return properties;
  return {};
}

function text(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function numberOf(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const cleaned = value.replace(/\s/g, "").replace(/,/g, "");
      if (cleaned && Number.isFinite(Number(cleaned))) return Number(cleaned);
    }
  }
  return null;
}

function canonicalVertiente(value: string | null) {
  if (!value) return "Sin clasificar";
  const plain = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (plain.includes("sabana") || plain.includes("tres palos")) return VERTIENTES.sabana;
  if (plain.includes("marques") || plain.includes("litoral") || plain.includes("costero")) {
    return VERTIENTES.litoral;
  }
  if (plain.includes("bahia") || plain.includes("santa lucia")) return VERTIENTES.bahia;
  return value;
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function topeCobertura(value: number | null) {
  if (value == null) return null;
  return Math.min(100, value);
}

export function normalizeSubcuencas(
  collection: FeatureCollection,
): FeatureCollection<Polygon | MultiPolygon, SubcuencaProps> {
  const features: SubcuencaFeature[] = collection.features.flatMap((feature, index) => {
    if (feature.geometry?.type !== "Polygon" && feature.geometry?.type !== "MultiPolygon") {
      return [];
    }
    const record = recordOf(feature.properties);
    const clave = text(record, ["clave", "CLAVE", "cve", "CVE", "id", "ID", "subcuenca", "SUBCUENCA"])
      ?? `SC-${String(index + 1).padStart(2, "0")}`;
    const nombre = text(record, ["nombre", "NOMBRE", "name", "NAME", "nom", "NOM"]) ?? `Subcuenca ${clave}`;
    const viviendas = numberOf(record, ["viviendas", "VIVIENDAS", "viv", "VIV"]);
    let deficitAguaViv = numberOf(record, ["deficit_agua_viv", "DEFICIT_AGUA_VIV", "viv_sin_agua"]);
    let deficitAguaPct = numberOf(record, ["deficit_agua_pct", "DEFICIT_AGUA", "deficit_agua"]);
    let deficitDrenajeViv = numberOf(record, ["deficit_drenaje_viv", "DEFICIT_DRENAJE_VIV", "viv_sin_drenaje"]);
    let deficitDrenajePct = numberOf(record, ["deficit_drenaje_pct", "DEFICIT_DRENAJE", "deficit_drenaje"]);

    if (deficitAguaViv == null && deficitAguaPct != null && viviendas != null) {
      deficitAguaViv = Math.round((viviendas * deficitAguaPct) / 100);
    }
    if (deficitAguaPct == null && deficitAguaViv != null && viviendas) {
      deficitAguaPct = round1((deficitAguaViv / viviendas) * 100);
    }
    if (deficitDrenajeViv == null && deficitDrenajePct != null && viviendas != null) {
      deficitDrenajeViv = Math.round((viviendas * deficitDrenajePct) / 100);
    }
    if (deficitDrenajePct == null && deficitDrenajeViv != null && viviendas) {
      deficitDrenajePct = round1((deficitDrenajeViv / viviendas) * 100);
    }

    const center = centroidOf(feature.geometry);
    const area = numberOf(record, ["area_ha", "AREA_HA", "hectareas", "HECTAREAS", "ha"]);
    const properties: SubcuencaProps = {
      clave,
      nombre,
      vertiente: canonicalVertiente(text(record, ["vertiente", "VERTIENTE", "cuenca_vertiente"])),
      poblacion: numberOf(record, ["poblacion", "POBLACION", "población", "hab", "HAB", "pob"]),
      viviendas,
      deficit_agua_viv: deficitAguaViv,
      deficit_agua_pct: deficitAguaPct,
      deficit_drenaje_viv: deficitDrenajeViv,
      deficit_drenaje_pct: deficitDrenajePct,
      rsu_ton_dia: numberOf(record, ["rsu_ton_dia", "RSU_TON_DIA", "rsu", "RSU"]),
      arboles_nativos: numberOf(record, ["arboles_nativos", "ARBOLES_NATIVOS", "arboles"]),
      arboles_restauracion: numberOf(record, ["arboles_restauracion", "ARBOLES_RESTAURACION"]),
      arboles_urbanos: numberOf(record, ["arboles_urbanos", "ARBOLES_URBANOS"]),
      reforestacion_ha: numberOf(record, ["reforestacion_ha", "REFORESTACION_HA"]),
      especies: text(record, ["especies", "ESPECIES"]),
      gaviones: numberOf(record, ["gaviones", "GAVIONES"]),
      desarenadores: numberOf(record, ["desarenadores", "DESARENADORES"]),
      plantas_biobox: numberOf(record, ["plantas_biobox", "PLANTAS_BIOBOX", "biobox", "Total_Plantas"]),
      dma: numberOf(record, ["dma", "DMA"]),
      area_ha: area ?? Math.round(areaHa(feature.geometry) * 100) / 100,
      centro_lon: numberOf(record, ["centro_lon", "CENTRO_LON"]) ?? center?.lon ?? null,
      centro_lat: numberOf(record, ["centro_lat", "CENTRO_LAT"]) ?? center?.lat ?? null,
      caudal_sanitario_ls: numberOf(record, ["caudal_sanitario_ls", "Q_Sanitario_100pct_Ls"]),
      caudal_medio_ls: numberOf(record, ["caudal_medio_ls", "Q_Medio_Sanitario_Ls"]),
      caudal_max_ls: numberOf(record, ["caudal_max_ls", "Q_Max_Inst_Ls"]),
      densidad_hab_ha: numberOf(record, ["densidad_hab_ha", "Densidad_hab_ha"]),
      cobertura_saneamiento_pct: topeCobertura(numberOf(record, ["cobertura_saneamiento_pct", "Cobertura_Saneamiento_pct"])),
      gasto_diario_m3: numberOf(record, ["gasto_diario_m3", "Gasto_Diario_m3_d"]),
      modulos_biobox: numberOf(record, ["modulos_biobox", "Modulos_BIOBOX_15Ls"]),
      coef_harmon: numberOf(record, ["coef_harmon", "Coef_Harmon"]),
      muestra: record.muestra === true,
    };

    const normalized: SubcuencaFeature = {
      type: "Feature",
      id: clave,
      properties,
      geometry: feature.geometry,
    };
    return [normalized];
  });

  return { type: "FeatureCollection", features };
}

export function asProperties(feature: Feature): Record<string, unknown> {
  return recordOf(feature.properties);
}
