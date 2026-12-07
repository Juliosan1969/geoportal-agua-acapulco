import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";
import { areaHa, centroidOf, pointInGeometry } from "./geo";
import { asProperties } from "./normalize";
import type { PortalData, SubcuencaProps } from "./types";

function linkedClave(properties: Record<string, unknown>) {
  const value = properties.subcuenca
    ?? properties.SUBCUENCA
    ?? properties.Clave_Subcuenca
    ?? properties.clave_sub
    ?? properties.CLAVE_SUB;
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

function numeric(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

function indexByClave(collection: FeatureCollection, keys: string[]) {
  const index = new Map<string, Record<string, unknown>>();
  for (const feature of collection.features) {
    const properties = asProperties(feature);
    const clave = keys.map((key) => properties[key]).find((value) => typeof value === "string" && value.trim());
    if (typeof clave === "string") index.set(clave.trim(), properties);
  }
  return index;
}

function obraTipo(properties: Record<string, unknown>) {
  const raw = String(properties.tipo ?? properties.TIPO ?? properties.tipo_obra ?? "").toLowerCase();
  if (raw.includes("desaren")) return "desarenador";
  if (raw.includes("gav")) return "gavion";
  return "otro";
}

function pointOf(feature: Feature): Position | null {
  if (feature.geometry?.type === "Point") return feature.geometry.coordinates;
  return null;
}

function belongs(
  feature: Feature,
  clave: string,
  geometry: Polygon | MultiPolygon,
) {
  const properties = asProperties(feature);
  const linked = linkedClave(properties);
  if (linked) return linked === clave;
  const point = pointOf(feature);
  if (point) return pointInGeometry(point[0], point[1], geometry);
  if (feature.geometry?.type === "Polygon" || feature.geometry?.type === "MultiPolygon") {
    const center = centroidOf(feature.geometry);
    return center ? pointInGeometry(center.lon, center.lat, geometry) : false;
  }
  return false;
}

function countWhere(
  collection: FeatureCollection,
  clave: string,
  geometry: Polygon | MultiPolygon,
  accept: (feature: Feature) => boolean,
) {
  return collection.features.reduce((total, feature) => {
    if (!accept(feature) || !belongs(feature, clave, geometry)) return total;
    return total + 1;
  }, 0);
}

function reforestHa(
  collection: FeatureCollection,
  clave: string,
  geometry: Polygon | MultiPolygon,
) {
  return collection.features.reduce((total, feature) => {
    if (feature.geometry?.type !== "Polygon" && feature.geometry?.type !== "MultiPolygon") return total;
    if (!belongs(feature, clave, geometry)) return total;
    const properties = asProperties(feature);
    const stated = properties.area_ha ?? properties.AREA_HA;
    if (typeof stated === "number" && Number.isFinite(stated)) return total + stated;
    return total + areaHa(feature.geometry);
  }, 0);
}

function hadNumber(record: Record<string, unknown>, keys: string[]) {
  return keys.some((key) => {
    const value = record[key];
    return typeof value === "number" || (typeof value === "string" && value.trim() !== "");
  });
}

type DistritoSuma = {
  dma: number;
  viviendas: number;
  poblacion: number;
  agua: number;
  drenaje: number;
};

function sumarDistritos(collection: FeatureCollection) {
  const sums = new Map<string, DistritoSuma>();
  for (const feature of collection.features) {
    const properties = asProperties(feature);
    const clave = linkedClave(properties);
    if (!clave) continue;
    const current = sums.get(clave) ?? { dma: 0, viviendas: 0, poblacion: 0, agua: 0, drenaje: 0 };
    current.dma += 1;
    current.viviendas += numeric(properties, ["viviendas", "TVIVPARHAB_DMA"]) ?? 0;
    current.poblacion += numeric(properties, ["poblacion", "POBTOT_DMA"]) ?? 0;
    current.agua += numeric(properties, ["deficit_agua_viv", "VIV_SIN_AGUA_DMA"]) ?? 0;
    current.drenaje += numeric(properties, ["deficit_drenaje_viv", "VIV_SIN_DRENAJ_DMA"]) ?? 0;
    sums.set(clave, current);
  }
  return sums;
}

export function enrichPortal(data: Omit<PortalData, "muestra">): PortalData {
  const obrasClasificadas = data.obras.features.some(
    (feature) => obraTipo(asProperties(feature)) !== "otro",
  );
  const caudalPorClave = indexByClave(data.caudal, ["Clave_Subcuenca", "clave", "subcuenca"]);
  const distritos = sumarDistritos(data.dma334);

  const features = data.subcuencas.features.map((feature) => {
    const source = asProperties(feature);
    const props: SubcuencaProps = { ...feature.properties };
    const caudal = caudalPorClave.get(props.clave);
    if (caudal) {
      props.caudal_medio_ls ??= numeric(caudal, ["Q_Medio_Sanitario_Ls", "caudal_medio_ls"]);
      props.caudal_max_ls ??= numeric(caudal, ["Q_Max_Inst_Ls", "caudal_max_ls"]);
      props.densidad_hab_ha ??= numeric(caudal, ["Densidad_hab_ha", "densidad_hab_ha"]);
      props.modulos_biobox ??= numeric(caudal, ["Modulos_BIOBOX_15Ls", "modulos_biobox"]);
      props.coef_harmon ??= numeric(caudal, ["Coef_Harmon", "coef_harmon"]);
      props.poblacion ??= numeric(caudal, ["Pob_WorldPop", "poblacion"]);
      props.area_ha ??= numeric(caudal, ["Area_ha", "area_ha"]);
    }
    const distrito = distritos.get(props.clave);
    if (distrito) {
      props.dma ??= distrito.dma;
      if (props.viviendas == null && distrito.viviendas > 0) props.viviendas = distrito.viviendas;
      if (props.poblacion == null && distrito.poblacion > 0) props.poblacion = distrito.poblacion;
      if (props.deficit_agua_viv == null) props.deficit_agua_viv = distrito.agua;
      if (props.deficit_drenaje_viv == null) props.deficit_drenaje_viv = distrito.drenaje;
      if (props.deficit_agua_pct == null && distrito.viviendas > 0) {
        props.deficit_agua_pct = Math.round((distrito.agua / distrito.viviendas) * 1000) / 10;
      }
      if (props.deficit_drenaje_pct == null && distrito.viviendas > 0) {
        props.deficit_drenaje_pct = Math.round((distrito.drenaje / distrito.viviendas) * 1000) / 10;
      }
    }
    if (!hadNumber(source, ["gaviones", "GAVIONES"])) {
      const total = obrasClasificadas
        ? countWhere(data.obras, props.clave, feature.geometry, (item) => obraTipo(asProperties(item)) === "gavion")
        : 0;
      props.gaviones = total > 0 ? total : null;
    }
    if (!hadNumber(source, ["desarenadores", "DESARENADORES"])) {
      const total = obrasClasificadas
        ? countWhere(data.obras, props.clave, feature.geometry, (item) => obraTipo(asProperties(item)) === "desarenador")
        : 0;
      props.desarenadores = total > 0 ? total : null;
    }
    if (!hadNumber(source, ["plantas_biobox", "PLANTAS_BIOBOX", "biobox", "Total_Plantas"])) {
      const total = data.biobox.features.length
        ? countWhere(data.biobox, props.clave, feature.geometry, () => true)
        : 0;
      props.plantas_biobox = total > 0 ? total : null;
    }
    if (!hadNumber(source, ["dma", "DMA"]) && props.dma == null) {
      const total = data.dma.features.length
        ? countWhere(data.dma, props.clave, feature.geometry, () => true)
        : 0;
      props.dma = total > 0 ? total : null;
    }
    if (props.reforestacion_ha == null && data.reforestacion.features.length) {
      props.reforestacion_ha = Math.round(reforestHa(data.reforestacion, props.clave, feature.geometry) * 100) / 100;
    }
    if (props.arboles_nativos == null && props.reforestacion_ha) {
      props.arboles_nativos = Math.round(props.reforestacion_ha * 500);
    }
    return { ...feature, properties: props };
  });

  return {
    ...data,
    subcuencas: { type: "FeatureCollection", features },
    muestra: features.some((feature) => feature.properties.muestra),
  };
}
