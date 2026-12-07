import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { pointInGeometry } from "./geo";
import { reportWgs84, reprojectToWgs84 } from "./reproject";
import { enrichPortal } from "./enrich";
import { normalizeSubcuencas } from "./normalize";
import { corregirVertientes } from "./vertiente";
import type { PortalData } from "./types";

const FILES = {
  subcuencas: "/data/20A_SUBCUENCAS_ESCALONADAS.geojson",
  subcuencasRespaldo: "/data/subcuencas_53.geojson",
  cuencas: "/data/08_CUENCAS_HIDROLOGICAS_ACAPULCO.geojson",
  dma: "/data/dma_298.geojson",
  dma334: "/data/DMA_334_DIDTRITOS100.geojson",
  dma334Propuestos: "/data/DMA_334_PROPUESTOS_32614V2.geojson",
  obras: "/data/OBRAS_HIDRAULICAS_DES_Y_PGAVION.geojson",
  biobox: "/data/PLANTAS_BIOBOX.geojson",
  bioboxSistema: "/data/20B_SISTEMA_PLANTAS_DESCENTRALIZADO.geojson",
  arroyos: "/data/14A_ARROYOS_PRINCIPALES.geojson",
  red: "/data/14B_RED_SECUNDARIA.geojson",
  caudal: "/data/16B_POBLACIO_CAUDAL.geojson",
  reforestacion: "/data/reforestacion_2716ha.geojson",
  impermeables: "/data/POLIGONOS_IMPERMEABLES.geojson",
  permeables: "/data/POLIGONOS_PERMEABLES.geojson",
  prioridad: "/data/PRIORIDAD_REFORESTACION_CUENAS.geojson",
  rezago: "/data/REZAGO_SOCIAL_HIDRICO.geojson",
  semaforo: "/data/SEMAFORO_RIESGO_INCENDIOS.geojson",
  zona: "/data/ZONA_ESTUDIO.geojson",
  diagnostico: "/data/subcuencas_diagnostico_dma_32614.geojson",
  plantasMuestra: "/data/plantas_biobox_98.geojson",
} as const;

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

async function fetchCollection(url: string): Promise<FeatureCollection> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se encontró ${url}.`);
  }
  const data: unknown = await response.json();
  if (
    !data
    || typeof data !== "object"
    || (data as FeatureCollection).type !== "FeatureCollection"
    || !Array.isArray((data as FeatureCollection).features)
  ) {
    throw new Error(`${url} no es un FeatureCollection GeoJSON válido.`);
  }
  const normalized = reprojectToWgs84(data as FeatureCollection);
  reportWgs84(url.split("/").pop() ?? url, normalized);
  return normalized;
}

async function loadOptional(url: string, avisos: string[]) {
  try {
    return await fetchCollection(url);
  } catch (error) {
    const message = error instanceof Error ? error.message : `No se pudo cargar ${url}.`;
    avisos.push(message);
    console.info(`[geoportal] ${url.split("/").pop() ?? url} · 0 features válidas / 0 · bbox sin extensión · ${message}`);
    return EMPTY;
  }
}

function text(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function num(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return undefined;
}

function rewrite(
  collection: FeatureCollection,
  mapProps: (properties: Record<string, unknown>, feature: Feature) => Record<string, unknown>,
): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: collection.features.map((feature) => {
      const properties = mapProps((feature.properties ?? {}) as Record<string, unknown>, feature);
      const id = text(properties, ["clave", "id"]) || feature.id;
      return { ...feature, id: id || feature.id, properties };
    }),
  };
}

function prepareSubcuencas(collection: FeatureCollection) {
  const real = collection.features.some((feature) => {
    const properties = (feature.properties ?? {}) as Record<string, unknown>;
    return typeof properties.Clave_Subcuenca === "string";
  });
  if (!real) return collection;
  return rewrite(collection, (properties) => ({
    clave: properties.Clave_Subcuenca,
    nombre: properties.Clave_Subcuenca,
    vertiente: properties.Cuenca_Receptora,
    poblacion: properties.Pob_WorldPop,
    area_ha: properties.Area_ha,
    plantas_biobox: properties.Total_Plantas,
    caudal_sanitario_ls: properties.Q_Sanitario_100pct_Ls,
    cobertura_saneamiento_pct: properties.Cobertura_Saneamiento_pct,
    gasto_diario_m3: properties.Gasto_Diario_m3_d,
    capex_mxn: properties.CAPEX_Total_MXN,
    muestra: false,
  }));
}

function prepareDistritos(collection: FeatureCollection) {
  return rewrite(collection, (properties) => ({
    ...properties,
    clave: text(properties, ["ID_DMA", "clave", "fid"]),
    nombre: text(properties, ["ID_DMA", "nombre", "clave"]),
    subcuenca: text(properties, ["Clave_Subcuenca", "subcuenca"]),
    subcuenca_nombre: text(properties, ["Cuenca_Receptora", "subcuenca_nombre"]),
    poblacion: num(properties, ["POBTOT_DMA", "poblacion"]),
    viviendas: num(properties, ["TVIVPARHAB_DMA", "viviendas"]),
    deficit_agua_viv: num(properties, ["VIV_SIN_AGUA_DMA"]),
    deficit_drenaje_viv: num(properties, ["VIV_SIN_DRENAJ_DMA"]),
    deficit_agua_pct: num(properties, ["PCT_SIN_AGUA_DMA"]),
    deficit_drenaje_pct: num(properties, ["PCT_SIN_DRENAJ_DMA"]),
    area_ha: num(properties, ["Area_DMA_ha", "area_ha"]),
    caudal_ls: num(properties, [
      "Q_Demanda_Media_Ls",
      "Q_Medio_Sanitario_Ls",
      "Q_Sanitario_100pct_Ls",
      "caudal_ls",
    ]),
    nivel: text(properties, ["Nivel_Carencia"]),
  }));
}

function preparePlantas(collection: FeatureCollection) {
  return rewrite(collection, (properties) => ({
    ...properties,
    clave: text(properties, ["ID_Planta", "clave"]),
    nombre: text(properties, ["ID_Planta", "nombre", "clave"]),
    subcuenca: text(properties, ["Clave_Subcuenca", "subcuenca"]),
    subcuenca_nombre: text(properties, ["Cuenca_Receptora", "subcuenca_nombre"]),
    tipo: "biobox",
    tipo_etiqueta: text(properties, ["Modelo_Modular", "tipo_etiqueta"]) || "Planta modular BIOBOX",
    capacidad_lps: num(properties, ["Capacidad_BIOBOX_Ls", "capacidad_lps"]),
    estado: text(properties, ["Fase_Ejecucion", "estado"]),
    ubicacion: text(properties, ["Ubicacion_Hidrologica"]),
  }));
}

function tipoObra(raw: string) {
  const value = raw.toLowerCase();
  if (value.includes("desaren")) return "desarenador";
  if (value.includes("gav")) return "gavion";
  return "otro";
}

function prepareObras(collection: FeatureCollection) {
  return rewrite(collection, (properties) => {
    const etiqueta = text(properties, ["Tipo_Obra", "tipo_etiqueta", "tipo", "TIPO"]);
    return {
      ...properties,
      clave: text(properties, ["ID_Obra", "clave", "fid"]),
      nombre: text(properties, ["ID_Obra", "nombre", "clave"]),
      tipo: tipoObra(etiqueta),
      tipo_etiqueta: etiqueta,
      subcuenca: text(properties, ["Clave_Subcuenca", "subcuenca"]),
      subcuenca_nombre: text(properties, ["Clasificacion_Subcuenca", "subcuenca_nombre"]),
      estado: text(properties, ["Zona_Cuenca", "estado"]),
      muestra: properties.muestra === true,
    };
  });
}

function obrasDentroDeSubcuencas(
  collection: FeatureCollection,
  subcuencas: FeatureCollection,
  avisos: string[],
) {
  const sinteticas = collection.features.filter((feature) => {
    const properties = (feature.properties ?? {}) as Record<string, unknown>;
    return properties.muestra === true;
  });
  if (sinteticas.length > 0) {
    const message = `Se omitieron ${sinteticas.length} obras pluviales de la rejilla de muestra.`;
    avisos.push(message);
    console.warn(`[geoportal] ${message}`);
  }

  const polygons = subcuencas.features.flatMap((feature) => {
    const geometry = feature.geometry;
    if (!geometry || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) return [];
    return [geometry as Polygon | MultiPolygon];
  });
  const dentro: Feature[] = [];
  const fuera: string[] = [];
  for (const feature of collection.features) {
    const properties = (feature.properties ?? {}) as Record<string, unknown>;
    if (properties.muestra === true) continue;
    const point = feature.geometry?.type === "Point" ? feature.geometry.coordinates : null;
    const lon = point?.[0];
    const lat = point?.[1];
    const inside = typeof lon === "number"
      && typeof lat === "number"
      && polygons.some((polygon) => pointInGeometry(lon, lat, polygon));
    if (inside) {
      dentro.push(feature);
      continue;
    }
    fuera.push(text(properties, ["clave", "ID_Obra", "nombre"]) || "sin clave");
  }
  if (fuera.length > 0) {
    const lista = fuera.slice(0, 12).join(", ");
    const resto = fuera.length > 12 ? ` y ${fuera.length - 12} más` : "";
    const message = `${fuera.length} obras pluviales quedan fuera de las 53 subcuencas y no se dibujan: ${lista}${resto}.`;
    avisos.push(message);
    console.warn(`[geoportal] ${message}`);
  }
  return { type: "FeatureCollection" as const, features: dentro };
}

function prepareLineas(collection: FeatureCollection) {
  return rewrite(collection, (properties) => ({
    ...properties,
    clave: text(properties, ["ID_Tramo", "clave", "fid"]),
    nombre: text(properties, ["ID_Tramo", "nombre"]),
    jerarquia: text(properties, ["Jerarquia", "jerarquia"]),
    longitud_m: num(properties, ["Longitud_m", "longitud_m"]),
    pendiente_pct: num(properties, ["Pendiente_pct", "pendiente_pct"]),
  }));
}

function mergeByClave(left: FeatureCollection, right: FeatureCollection) {
  const seen = new Set<string>();
  const features: Feature[] = [];
  for (const feature of [...left.features, ...right.features]) {
    const properties = (feature.properties ?? {}) as Record<string, unknown>;
    const clave = text(properties, ["clave", "ID_Planta", "ID_DMA", "fid"]);
    if (clave && seen.has(clave)) continue;
    if (clave) seen.add(clave);
    features.push(feature);
  }
  return { type: "FeatureCollection" as const, features };
}

export async function loadPortalData(): Promise<PortalData> {
  const avisos: string[] = [];
  let subcuencasRaw: FeatureCollection;
  try {
    subcuencasRaw = await fetchCollection(FILES.subcuencas);
  } catch (error) {
    avisos.push(error instanceof Error ? error.message : "No se pudieron cargar las subcuencas escalonadas.");
    subcuencasRaw = await fetchCollection(FILES.subcuencasRespaldo);
  }

  const [
    cuencas,
    dma,
    dma334,
    dma334Propuestos,
    obras,
    biobox,
    bioboxSistema,
    arroyos,
    red,
    caudal,
    reforestacion,
  ] = await Promise.all([
    loadOptional(FILES.cuencas, avisos),
    loadOptional(FILES.dma, avisos),
    loadOptional(FILES.dma334, avisos),
    loadOptional(FILES.dma334Propuestos, avisos),
    loadOptional(FILES.obras, avisos),
    loadOptional(FILES.biobox, avisos),
    loadOptional(FILES.bioboxSistema, avisos),
    loadOptional(FILES.arroyos, avisos),
    loadOptional(FILES.red, avisos),
    loadOptional(FILES.caudal, avisos),
    loadOptional(FILES.reforestacion, avisos),
    loadOptional(FILES.subcuencasRespaldo, avisos),
    loadOptional(FILES.impermeables, avisos),
    loadOptional(FILES.permeables, avisos),
    loadOptional(FILES.prioridad, avisos),
    loadOptional(FILES.rezago, avisos),
    loadOptional(FILES.semaforo, avisos),
    loadOptional(FILES.zona, avisos),
    loadOptional(FILES.diagnostico, avisos),
    loadOptional(FILES.plantasMuestra, avisos),
  ]);

  const subcuencas = normalizeSubcuencas(prepareSubcuencas(subcuencasRaw));
  corregirVertientes(subcuencas, cuencas, arroyos);
  return enrichPortal({
    subcuencas,
    cuencas,
    dma: prepareDistritos(dma),
    dma334: prepareDistritos(mergeByClave(dma334, dma334Propuestos)),
    obras: obrasDentroDeSubcuencas(prepareObras(obras), subcuencas, avisos),
    biobox: preparePlantas(mergeByClave(biobox, bioboxSistema)),
    arroyos: prepareLineas(arroyos),
    red: prepareLineas(red),
    caudal,
    reforestacion,
    avisos,
  });
}
