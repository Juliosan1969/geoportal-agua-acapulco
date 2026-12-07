import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";

export type LayerKey =
  | "cuencas"
  | "subcuencas"
  | "arroyos"
  | "red"
  | "dma"
  | "dma334"
  | "obras"
  | "biobox"
  | "reforestacion";

export type BasemapId = "claro" | "satelite";

export interface SubcuencaProps {
  clave: string;
  nombre: string;
  vertiente: string;
  poblacion: number | null;
  viviendas: number | null;
  deficit_agua_viv: number | null;
  deficit_agua_pct: number | null;
  deficit_drenaje_viv: number | null;
  deficit_drenaje_pct: number | null;
  rsu_ton_dia: number | null;
  arboles_nativos: number | null;
  arboles_restauracion: number | null;
  arboles_urbanos: number | null;
  reforestacion_ha: number | null;
  especies: string | null;
  gaviones: number | null;
  desarenadores: number | null;
  plantas_biobox: number | null;
  dma: number | null;
  area_ha: number | null;
  centro_lon: number | null;
  centro_lat: number | null;
  caudal_sanitario_ls: number | null;
  caudal_medio_ls: number | null;
  caudal_max_ls: number | null;
  densidad_hab_ha: number | null;
  cobertura_saneamiento_pct: number | null;
  gasto_diario_m3: number | null;
  modulos_biobox: number | null;
  coef_harmon: number | null;
  muestra: boolean;
}

export interface Cercania {
  id: string;
  titulo: string;
  detalle: string;
  distancia_m: number;
}

export interface DistritoFicha {
  clave: string;
  poblacion: number | null;
  viviendas: number | null;
  area_ha: number | null;
  caudal_ls: number | null;
}

export interface SitioConsulta {
  lng: number;
  lat: number;
  arroyos: Cercania[];
  red: Cercania[];
}

export type SubcuencaFeature = Feature<Polygon | MultiPolygon, SubcuencaProps>;

export interface PortalData {
  subcuencas: FeatureCollection<Polygon | MultiPolygon, SubcuencaProps>;
  cuencas: FeatureCollection;
  dma: FeatureCollection;
  dma334: FeatureCollection;
  obras: FeatureCollection;
  biobox: FeatureCollection;
  arroyos: FeatureCollection;
  red: FeatureCollection;
  caudal: FeatureCollection;
  reforestacion: FeatureCollection;
  avisos: string[];
  muestra: boolean;
}

export interface WaterMapHandle {
  flyToAcapulco: () => void;
  fitSubcuenca: (clave: string) => void;
  flyTo: (lng: number, lat: number, zoom?: number) => void;
}

export interface DetectedLocation {
  lng: number;
  lat: number;
  accuracy: number | null;
  clave: string | null;
  subcuenca: string;
  distrito: string;
  origen: "gps" | "ajuste";
}
