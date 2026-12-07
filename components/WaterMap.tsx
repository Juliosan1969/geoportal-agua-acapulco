"use client";

import { useEffect, useRef } from "react";
import {
  Map as MlMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import type { FeatureCollection, GeoJsonProperties } from "geojson";
import { CENTER, VERTIENTES, ZOOM } from "@/lib/constants";
import { boundsOf } from "@/lib/geo";
import type { BasemapId, LayerKey, PortalData, WaterMapHandle } from "@/lib/types";
import "maplibre-gl/dist/maplibre-gl.css";

const LAYER_GROUPS: Record<LayerKey, string[]> = {
  cuencas: ["cuencas-fill", "cuencas-line"],
  subcuencas: ["subcuencas-fill", "subcuencas-line"],
  arroyos: ["arroyos-casing", "arroyos"],
  red: ["red-casing", "red"],
  dma: ["dma-fill", "dma-line"],
  dma334: ["dma334-fill", "dma334-line"],
  obras: ["obras"],
  biobox: ["biobox"],
  reforestacion: ["reforestacion-fill", "reforestacion-line"],
};

const SOURCE_KEYS = [
  "cuencas",
  "subcuencas",
  "reforestacion",
  "dma",
  "dma334",
  "red",
  "arroyos",
  "obras",
  "biobox",
] as const;

const CARTO_POSITRON = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

type StyleInput = NonNullable<ConstructorParameters<typeof MlMap>[0]["style"]>;

function rasterStyle(tiles: string[], attribution: string): Exclude<StyleInput, string> {
  return {
    version: 8,
    sources: {
      base: {
        type: "raster",
        tiles,
        tileSize: 256,
        attribution,
      },
    },
    layers: [{ id: "base", type: "raster", source: "base" }],
  };
}

function styleFor(basemap: BasemapId): StyleInput {
  if (basemap === "satelite") {
    return rasterStyle(
      ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      "Imágenes © Esri, Maxar, Earthstar Geographics",
    );
  }
  return CARTO_POSITRON;
}

function propsOf(properties: GeoJsonProperties | undefined) {
  return (properties ?? {}) as Record<string, unknown>;
}

function textOf(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

type WaterMapProps = {
  data: PortalData | null;
  basemap: BasemapId;
  layers: Record<LayerKey, boolean>;
  selectedClave: string | null;
  userPoint: { lng: number; lat: number } | null;
  onSelect: (clave: string | null, lng: number, lat: number) => void;
  onMovePerson: (lng: number, lat: number) => void;
  apiRef: React.RefObject<WaterMapHandle | null>;
};

export default function WaterMap({
  data,
  basemap,
  layers,
  selectedClave,
  userPoint,
  onSelect,
  onMovePerson,
  apiRef,
}: WaterMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const hoverRef = useRef<string | number | null>(null);
  const ensureRef = useRef<(() => void) | null>(null);
  const stateRef = useRef({ data, basemap, layers, selectedClave, userPoint, onSelect, onMovePerson });

  useEffect(() => {
    stateRef.current = { data, basemap, layers, selectedClave, userPoint, onSelect, onMovePerson };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setWorkerUrl("/vendor/maplibre-gl-worker.js");
    const map = new MlMap({
      container,
      style: styleFor(stateRef.current.basemap),
      center: CENTER,
      zoom: ZOOM,
      minZoom: 9,
      maxZoom: 18,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      fadeDuration: 0,
      refreshExpiredTiles: false,
      attributionControl: { compact: true },
      locale: {
        "NavigationControl.ZoomIn": "Acercar",
        "NavigationControl.ZoomOut": "Alejar",
        "NavigationControl.ResetBearing": "Restablecer norte",
        "ScaleControl.Meters": "m",
        "ScaleControl.Kilometers": "km",
        "Popup.Close": "Cerrar",
        "AttributionControl.ToggleAttribution": "Atribución",
      },
    });

    map.addControl(new NavigationControl({ showCompass: false }), "top-left");
    map.addControl(new ScaleControl({ maxWidth: 100, unit: "metric" }), "top-right");
    mapRef.current = map;
    const popup = new Popup({
      closeButton: true,
      closeOnClick: true,
      focusAfterOpen: false,
      maxWidth: "260px",
      className: "gp-popup-wrap",
    });
    popupRef.current = popup;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const install = () => {
      const current = stateRef.current;
      if (!map.isStyleLoaded() || !current.data) return;

      const layerIds = Object.values(LAYER_GROUPS).flat();
      for (const id of layerIds) {
        if (map.getLayer(id)) map.removeLayer(id);
      }
      for (const id of SOURCE_KEYS) {
        if (map.getSource(id)) map.removeSource(id);
      }

      const satellite = current.basemap === "satelite";
      const resting = satellite ? 0.5 : 0.42;
      const hovered = satellite ? 0.64 : 0.55;
      const selected = satellite ? 0.72 : 0.62;
      const lineColor = satellite ? "#F8FAFC" : "#0F172A";
      const lineWidth = satellite ? 3.2 : 2.6;

      map.addSource("cuencas", { type: "geojson", data: current.data.cuencas });
      map.addSource("subcuencas", { type: "geojson", data: current.data.subcuencas });
      map.addSource("reforestacion", { type: "geojson", data: current.data.reforestacion });
      map.addSource("dma", { type: "geojson", data: current.data.dma });
      map.addSource("dma334", { type: "geojson", data: current.data.dma334 });
      map.addSource("red", { type: "geojson", data: current.data.red });
      map.addSource("arroyos", { type: "geojson", data: current.data.arroyos });
      map.addSource("obras", { type: "geojson", data: current.data.obras });
      map.addSource("biobox", { type: "geojson", data: current.data.biobox });

      map.addLayer({
        id: "cuencas-fill",
        type: "fill",
        source: "cuencas",
        paint: { "fill-color": satellite ? "#E2E8F0" : "#0F172A", "fill-opacity": satellite ? 0.16 : 0.1 },
      });
      map.addLayer({
        id: "cuencas-line",
        type: "line",
        source: "cuencas",
        paint: { "line-color": lineColor, "line-width": satellite ? 4 : 3.2, "line-opacity": 1 },
      });
      map.addLayer({
        id: "subcuencas-fill",
        type: "fill",
        source: "subcuencas",
        paint: {
          "fill-color": [
            "match",
            ["get", "vertiente"],
            VERTIENTES.bahia,
            "#0284C7",
            VERTIENTES.sabana,
            "#0D9488",
            VERTIENTES.litoral,
            "#0E7490",
            "#64748B",
          ],
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            selected,
            ["boolean", ["feature-state", "hover"], false],
            hovered,
            resting,
          ],
        },
      });
      map.addLayer({
        id: "reforestacion-fill",
        type: "fill",
        source: "reforestacion",
        paint: { "fill-color": "#14B8A6", "fill-opacity": satellite ? 0.62 : 0.5 },
      });
      map.addLayer({
        id: "reforestacion-line",
        type: "line",
        source: "reforestacion",
        paint: { "line-color": satellite ? "#CCFBF1" : "#0F766E", "line-width": 2.2 },
      });
      map.addLayer({
        id: "dma-fill",
        type: "fill",
        source: "dma",
        paint: { "fill-color": satellite ? "#F8FAFC" : "#334155", "fill-opacity": satellite ? 0.18 : 0.12 },
      });
      map.addLayer({
        id: "dma-line",
        type: "line",
        source: "dma",
        paint: {
          "line-color": satellite ? "#F8FAFC" : "#334155",
          "line-width": 2,
          "line-dasharray": [2, 1],
        },
      });
      map.addLayer({
        id: "dma334-fill",
        type: "fill",
        source: "dma334",
        paint: { "fill-color": "#F59E0B", "fill-opacity": satellite ? 0.34 : 0.22 },
      });
      map.addLayer({
        id: "dma334-line",
        type: "line",
        source: "dma334",
        paint: {
          "line-color": satellite ? "#FDE68A" : "#B45309",
          "line-width": 2.2,
          "line-dasharray": [2, 1],
        },
      });
      map.addLayer({
        id: "subcuencas-line",
        type: "line",
        source: "subcuencas",
        paint: {
          "line-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            "#F59E0B",
            satellite,
            lineColor,
            [
              "match",
              ["get", "vertiente"],
              VERTIENTES.bahia,
              "#0369A1",
              VERTIENTES.sabana,
              "#0F766E",
              VERTIENTES.litoral,
              "#155E75",
              lineColor,
            ],
          ],
          "line-width": ["case", ["boolean", ["feature-state", "selected"], false], satellite ? 5 : 4.2, lineWidth],
          "line-opacity": 1,
        },
      });
      map.addLayer({
        id: "red-casing",
        type: "line",
        source: "red",
        paint: { "line-color": "#ffffff", "line-width": satellite ? 6 : 4.6, "line-opacity": 0.95 },
      });
      map.addLayer({
        id: "red",
        type: "line",
        source: "red",
        paint: { "line-color": satellite ? "#F8FAFC" : "#334155", "line-width": satellite ? 3 : 2.2, "line-opacity": 1 },
      });
      map.addLayer({
        id: "arroyos-casing",
        type: "line",
        source: "arroyos",
        paint: { "line-color": "#ffffff", "line-width": satellite ? 7.5 : 6, "line-opacity": 1 },
      });
      map.addLayer({
        id: "arroyos",
        type: "line",
        source: "arroyos",
        paint: { "line-color": satellite ? "#38BDF8" : "#0369A1", "line-width": satellite ? 4 : 3.2, "line-opacity": 1 },
      });
      map.addLayer({
        id: "obras",
        type: "circle",
        source: "obras",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 6, 14, 11],
          "circle-color": [
            "match",
            ["get", "tipo"],
            "desarenador",
            "#D97706",
            "gavion",
            "#0284C7",
            "#0284C7",
          ],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
          "circle-opacity": 1,
        },
      });
      map.addLayer({
        id: "biobox",
        type: "circle",
        source: "biobox",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 7, 14, 12],
          "circle-color": "#2DD4BF",
          "circle-stroke-color": satellite ? "#042F2E" : "#ffffff",
          "circle-stroke-width": 2.5,
          "circle-opacity": 1,
        },
      });

      applyVisibility(map);
      applySelection(map);
    };

    const ensureLayers = () => {
      if (!map.isStyleLoaded() || !stateRef.current.data) return;
      const missing = SOURCE_KEYS.some((id) => !map.getSource(id));
      if (missing) {
        install();
        return;
      }
      const current = stateRef.current.data;
      const collections: Record<(typeof SOURCE_KEYS)[number], FeatureCollection> = {
        cuencas: current.cuencas,
        subcuencas: current.subcuencas,
        reforestacion: current.reforestacion,
        dma: current.dma,
        dma334: current.dma334,
        red: current.red,
        arroyos: current.arroyos,
        obras: current.obras,
        biobox: current.biobox,
      };
      for (const id of SOURCE_KEYS) {
        (map.getSource(id) as GeoJSONSource).setData(collections[id]);
      }
    };
    ensureRef.current = ensureLayers;

    const applyVisibility = (target: MlMap) => {
      for (const [key, ids] of Object.entries(LAYER_GROUPS) as [LayerKey, string[]][]) {
        const visibility = stateRef.current.layers[key] ? "visible" : "none";
        for (const id of ids) {
          if (target.getLayer(id)) target.setLayoutProperty(id, "visibility", visibility);
        }
      }
    };

    const applySelection = (target: MlMap) => {
      if (!target.getSource("subcuencas")) return;
      const clave = stateRef.current.selectedClave;
      for (const feature of stateRef.current.data?.subcuencas.features ?? []) {
        const id = feature.id;
        if (id == null) continue;
        target.setFeatureState(
          { source: "subcuencas", id },
          { selected: id === clave },
        );
      }
    };

    map.on("style.load", ensureLayers);
    map.on("idle", ensureLayers);
    if (map.isStyleLoaded()) ensureLayers();

    map.on("click", (event) => {
      const available = [
        "biobox",
        "obras",
        "arroyos",
        "red",
        "dma334-fill",
        "dma-fill",
        "subcuencas-fill",
      ].filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
      const lng = event.lngLat.lng;
      const lat = event.lngLat.lat;
      if (!available.length) {
        stateRef.current.onSelect(null, lng, lat);
        return;
      }
      const hits = map.queryRenderedFeatures(event.point, { layers: available });
      const basin = hits.find((hit) => hit.layer.id === "subcuencas-fill");
      const basinClave = textOf(propsOf(basin?.properties).clave);
      const hit = hits[0];
      if (!hit) {
        stateRef.current.onSelect(null, lng, lat);
        return;
      }
      const properties = propsOf(hit.properties);
      const parent = textOf(properties.subcuenca) || basinClave;
      const own = textOf(properties.clave);

      if (hit.layer.id === "subcuencas-fill" && own) {
        popup.remove();
        stateRef.current.onSelect(own, lng, lat);
        return;
      }
      if ((hit.layer.id === "dma-fill" || hit.layer.id === "dma334-fill") && parent) {
        showPopup(map, popup, event.lngLat, {
          title: textOf(properties.nombre) || textOf(properties.clave),
          lines: [
            hit.layer.id === "dma334-fill" ? "Distrito 334" : "Distrito hidrométrico",
            textOf(properties.nivel),
            properties.poblacion ? `${properties.poblacion} hab.` : "",
          ].filter(Boolean),
        });
        stateRef.current.onSelect(parent, lng, lat);
        return;
      }
      if (hit.layer.id === "arroyos" || hit.layer.id === "red") {
        showPopup(map, popup, event.lngLat, {
          title: textOf(properties.nombre) || textOf(properties.clave) || "Tramo",
          lines: [
            hit.layer.id === "arroyos" ? "Arroyo principal" : "Red secundaria",
            textOf(properties.jerarquia),
            properties.longitud_m ? `${Math.round(Number(properties.longitud_m))} m` : "",
          ].filter(Boolean),
        });
        stateRef.current.onSelect(parent || null, lng, lat);
        return;
      }
      if ((hit.layer.id === "obras" || hit.layer.id === "biobox") && parent) {
        const lines = [
          textOf(properties.tipo_etiqueta),
          textOf(properties.estado),
          textOf(properties.ubicacion),
          properties.capacidad_lps ? `${properties.capacidad_lps} L/s` : "",
          textOf(properties.subcuenca_nombre),
        ].filter(Boolean);
        showPopup(map, popup, event.lngLat, {
          title: textOf(properties.nombre) || textOf(properties.tipo_etiqueta),
          lines,
        });
        stateRef.current.onSelect(parent, lng, lat);
      }
    });

    map.on("mousemove", "subcuencas-fill", (event) => {
      map.getCanvas().style.cursor = "pointer";
      const next = event.features?.[0]?.id;
      if (next == null || next === hoverRef.current) return;
      if (hoverRef.current != null && map.getSource("subcuencas")) {
        map.setFeatureState({ source: "subcuencas", id: hoverRef.current }, { hover: false });
      }
      hoverRef.current = next;
      map.setFeatureState({ source: "subcuencas", id: next }, { hover: true });
    });

    map.on("mouseleave", "subcuencas-fill", () => {
      map.getCanvas().style.cursor = "";
      if (hoverRef.current != null && map.getSource("subcuencas")) {
        map.setFeatureState({ source: "subcuencas", id: hoverRef.current }, { hover: false });
      }
      hoverRef.current = null;
    });

    apiRef.current = {
      flyToAcapulco() {
        map.flyTo({ center: CENTER, zoom: ZOOM, duration: reducedMotion ? 0 : 700 });
      },
      flyTo(lng, lat, zoom = 14) {
        map.flyTo({ center: [lng, lat], zoom, duration: reducedMotion ? 0 : 800 });
      },
      fitSubcuenca(clave) {
        const feature = stateRef.current.data?.subcuencas.features.find((item) => {
          return item.properties.clave === clave;
        });
        if (!feature) return;
        const bounds = boundsOf(feature.geometry);
        if (!bounds) return;
        map.fitBounds(bounds, {
          padding: { top: 48, bottom: 168, left: 36, right: 36 },
          maxZoom: 14.4,
          duration: reducedMotion ? 0 : 800,
        });
      },
    };

    for (const id of ["arroyos", "red", "obras", "biobox", "dma-fill", "dma334-fill"]) {
      map.on("mouseenter", id, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", id, () => {
        map.getCanvas().style.cursor = "";
      });
    }

    return () => {
      ensureRef.current = null;
      apiRef.current = null;
      popup.remove();
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [apiRef]);

  useEffect(() => {
    if (!data) return;
    let attempts = 0;
    let timer = 0;
    const kick = () => {
      ensureRef.current?.();
      const map = mapRef.current;
      if (map?.isStyleLoaded() && SOURCE_KEYS.every((id) => map.getSource(id))) return;
      attempts += 1;
      if (attempts < 40) timer = window.setTimeout(kick, 200);
    };
    kick();
    return () => window.clearTimeout(timer);
  }, [data]);

  const basemapSeen = useRef<BasemapId | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (basemapSeen.current === null) {
      basemapSeen.current = basemap;
      return;
    }
    if (basemapSeen.current === basemap) return;
    basemapSeen.current = basemap;
    map.setStyle(styleFor(basemap));
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const [key, ids] of Object.entries(LAYER_GROUPS) as [LayerKey, string[]][]) {
      const visibility = layers[key] ? "visible" : "none";
      for (const id of ids) {
        if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visibility);
      }
    }
  }, [layers, data, basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getSource("subcuencas") || !data) return;
    for (const feature of data.subcuencas.features) {
      if (feature.id == null) continue;
      map.setFeatureState(
        { source: "subcuencas", id: feature.id },
        { selected: feature.id === selectedClave },
      );
    }
  }, [selectedClave, data, basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userPoint) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    let marker = markerRef.current;
    const created = !marker;
    if (!marker) {
      const element = personPinElement();
      marker = new Marker({ element, anchor: "bottom", draggable: true });
      marker.on("dragend", () => {
        const position = marker?.getLngLat();
        if (!position) return;
        stateRef.current.onMovePerson(position.lng, position.lat);
      });
      markerRef.current = marker;
    }
    const current = created ? null : marker.getLngLat();
    const moved = !current
      || Math.abs(current.lng - userPoint.lng) > 1e-7
      || Math.abs(current.lat - userPoint.lat) > 1e-7;
    if (moved) marker.setLngLat([userPoint.lng, userPoint.lat]);
    marker.addTo(map);
  }, [userPoint, data, basemap]);

  return (
    <div
      ref={containerRef}
      className="geoportal-map absolute inset-0"
      role="application"
      aria-label="Mapa del ciclo del agua en Acapulco"
    />
  );
}

const PERSON_PIN = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
  <path d="M18 2.2C9.8 2.2 3.2 8.7 3.2 16.7c0 9.8 12.2 24.2 13.7 26a1.1 1.1 0 0 0 1.8 0c1.5-1.8 13.7-16.2 13.7-26C32.4 8.7 25.8 2.2 18 2.2z" fill="#0F172A" stroke="#ffffff" stroke-width="2.4"/>
  <circle cx="18" cy="13.4" r="3.15" fill="#ffffff"/>
  <path d="M11.5 23.8c.65-3.05 3.1-4.7 6.5-4.7s5.85 1.65 6.5 4.7c.18.75-.4 1.45-1.15 1.45H12.65c-.75 0-1.33-.7-1.15-1.45z" fill="#ffffff"/>
</svg>`;

function personPinElement() {
  const element = document.createElement("div");
  element.className = "gp-person-marker";
  element.title = "Domicilio o sitio del reporte. Arrástralo para ajustar.";
  element.tabIndex = 0;
  element.setAttribute("role", "button");
  element.setAttribute("aria-label", "Domicilio o sitio del reporte. Arrástralo para ajustar la ubicación.");
  element.innerHTML = PERSON_PIN;
  return element;
}

function showPopup(
  map: MlMap,
  popup: Popup,
  lngLat: { lng: number; lat: number },
  content: { title: string; lines: string[] },
) {
  const root = document.createElement("div");
  root.className = "gp-popup";
  const title = document.createElement("p");
  title.className = "gp-title";
  title.textContent = content.title;
  root.append(title);
  for (const line of content.lines) {
    const meta = document.createElement("p");
    meta.className = "gp-meta";
    meta.textContent = line;
    root.append(meta);
  }
  popup.setLngLat(lngLat).setDOMContent(root).addTo(map);
}
