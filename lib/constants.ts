import type { LayerKey } from "./types";

export const CENTER: [number, number] = [-99.88, 16.86];
export const ZOOM = 11.5;

export const REPORT_ORIGIN = "https://reporteciudadano.albedriosystem.com";

export const VERTIENTES = {
  bahia: "Bahía de Santa Lucía",
  sabana: "Río de la Sabana–Tres Palos",
  litoral: "Litoral Costero–Puerto Marqués",
} as const;

export const VERTIENTE_COLOR: Record<string, string> = {
  [VERTIENTES.bahia]: "#0284C7",
  [VERTIENTES.sabana]: "#0D9488",
  [VERTIENTES.litoral]: "#0E7490",
};

export const INDICADORES = [
  "16,799.94 ha",
  "674,311 hab.",
  "53 Subcuencas",
  "298 DMA",
  "98 Plantas BIOBOX",
  "510 Obras Pluviales",
] as const;

export const LAYER_META: { key: LayerKey; label: string; detail: string }[] = [
  {
    key: "cuencas",
    label: "Cuencas hidrológicas",
    detail: "Cuencas receptoras de Acapulco",
  },
  {
    key: "subcuencas",
    label: "Subcuencas escalonadas",
    detail: "Unidad de consulta ciudadana",
  },
  {
    key: "arroyos",
    label: "Arroyos principales",
    detail: "Red de drenaje principal",
  },
  {
    key: "red",
    label: "Red secundaria",
    detail: "Tramos secundarios, apagada al inicio",
  },
  {
    key: "dma",
    label: "Distritos hidrométricos",
    detail: "298 DMA",
  },
  {
    key: "dma334",
    label: "Distritos 334",
    detail: "Consulta opcional de los dos archivos de distritos",
  },
  {
    key: "obras",
    label: "Obras pluviales",
    detail: "Gaviones y desarenadores exportados de QGIS",
  },
  {
    key: "biobox",
    label: "Plantas BIOBOX",
    detail: "Plantas y sistema descentralizado",
  },
  {
    key: "reforestacion",
    label: "Restauración forestal",
    detail: "2,716 ha aguas arriba",
  },
];

export function vertienteColor(vertiente: string) {
  return VERTIENTE_COLOR[vertiente] ?? "#475569";
}

export function buildReportUrl(
  lat: number,
  lng: number,
  subcuenca: string | null,
  distrito: string | null,
) {
  const url = new URL(REPORT_ORIGIN);
  url.searchParams.set("lat", lat.toFixed(6));
  url.searchParams.set("lng", lng.toFixed(6));
  url.searchParams.set("subcuenca", subcuenca?.trim() || "Subcuenca por confirmar");
  url.searchParams.set("distrito", distrito?.trim() || "Distrito por confirmar");
  return url.toString();
}
