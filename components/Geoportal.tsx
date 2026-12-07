"use client";

import dynamic from "next/dynamic";
import { LocateFixed, QrCode } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConsultaPanel } from "@/components/ConsultaPanel";
import { HeaderBar } from "@/components/HeaderBar";
import { OrdenReportePersona } from "@/components/OrdenReportePersona";
import { ReportModal } from "@/components/ReportModal";
import { VERTIENTES, vertienteColor } from "@/lib/constants";
import type { UbicacionDetectada } from "@/lib/geoUtils";
import { findSubcuencaAt } from "@/lib/locate";
import { loadPortalData } from "@/lib/load";
import { detectarSubcuencaYDistrito, fichaDeDistrito } from "@/lib/ubicacion";
import { cercaniasDeLineas } from "@/lib/nearby";
import type {
  BasemapId,
  DetectedLocation,
  DistritoFicha,
  LayerKey,
  PortalData,
  SitioConsulta,
  SubcuencaProps,
  WaterMapHandle,
} from "@/lib/types";

const WaterMap = dynamic(() => import("@/components/WaterMap"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center bg-[#E8EEF4] text-sm text-slate-600">
      Cargando mapa…
    </div>
  ),
});

const INITIAL_LAYERS: Record<LayerKey, boolean> = {
  cuencas: true,
  subcuencas: true,
  arroyos: true,
  red: false,
  dma: false,
  dma334: false,
  obras: true,
  biobox: true,
  reforestacion: false,
};

export function Geoportal() {
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [basemap, setBasemap] = useState<BasemapId>("claro");
  const [layers, setLayers] = useState(INITIAL_LAYERS);
  const [selectedClave, setSelectedClave] = useState<string | null>(null);
  const [selectionSource, setSelectionSource] = useState<"mapa" | "gps" | null>(null);
  const [detected, setDetected] = useState<DetectedLocation | null>(null);
  const [orden, setOrden] = useState<UbicacionDetectada | null>(null);
  const [consultaPunto, setConsultaPunto] = useState<{ lng: number; lat: number } | null>(null);
  const [distritoFicha, setDistritoFicha] = useState<DistritoFicha | null>(null);
  const [locateStatus, setLocateStatus] = useState<"idle" | "locating" | "inside" | "outside" | "denied" | "error">("idle");
  const [locateMessage, setLocateMessage] = useState<string | null>(null);
  const [mobileSheet, setMobileSheet] = useState<null | "ficha" | "capas">(null);
  const [reportOpen, setReportOpen] = useState(false);
  const apiRef = useRef<WaterMapHandle | null>(null);

  useEffect(() => {
    let cancel = false;
    loadPortalData()
      .then((portal) => {
        if (!cancel) setData(portal);
      })
      .catch((reason: unknown) => {
        if (!cancel) {
          setError(reason instanceof Error ? reason.message : "No se pudieron cargar las capas.");
        }
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (reportOpen) {
        setReportOpen(false);
        return;
      }
      setMobileSheet(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reportOpen]);

  const selected = useMemo<SubcuencaProps | null>(() => {
    if (!data || !selectedClave) return null;
    return data.subcuencas.features.find((feature) => feature.properties.clave === selectedClave)?.properties ?? null;
  }, [data, selectedClave]);

  const counts = useMemo<Record<LayerKey, number>>(() => {
    return {
      cuencas: data?.cuencas.features.length ?? 0,
      subcuencas: data?.subcuencas.features.length ?? 0,
      arroyos: data?.arroyos.features.length ?? 0,
      red: data?.red.features.length ?? 0,
      dma: data?.dma.features.length ?? 0,
      dma334: data?.dma334.features.length ?? 0,
      obras: data?.obras.features.length ?? 0,
      biobox: data?.biobox.features.length ?? 0,
      reforestacion: data?.reforestacion.features.length ?? 0,
    };
  }, [data]);

  const sitio = useMemo<SitioConsulta | null>(() => {
    if (!data) return null;
    const lng = consultaPunto?.lng ?? selected?.centro_lon ?? null;
    const lat = consultaPunto?.lat ?? selected?.centro_lat ?? null;
    if (lng == null || lat == null) return null;
    return {
      lng,
      lat,
      arroyos: cercaniasDeLineas(data.arroyos, lng, lat),
      red: cercaniasDeLineas(data.red, lng, lat),
    };
  }, [consultaPunto, data, selected]);

  useEffect(() => {
    if (!data) return;
    const lng = consultaPunto?.lng ?? selected?.centro_lon ?? null;
    const lat = consultaPunto?.lat ?? selected?.centro_lat ?? null;
    let cancel = false;
    if (lng == null || lat == null) {
      const clear = window.setTimeout(() => {
        if (!cancel) setDistritoFicha(null);
      }, 0);
      return () => {
        cancel = true;
        window.clearTimeout(clear);
      };
    }
    const primary = data.dma334.features.length ? data.dma334 : data.dma;
    const respaldo = data.dma334.features.length ? data.dma : undefined;
    void fichaDeDistrito(lng, lat, primary, respaldo).then((ficha) => {
      if (!cancel) setDistritoFicha(ficha);
    });
    return () => {
      cancel = true;
    };
  }, [consultaPunto, data, selected]);

  const exampleLabel = data?.subcuencas.features[0]
    ? `Ver ${data.subcuencas.features[0].properties.clave}`
    : "Ver una subcuenca";

  function toggleLayer(key: LayerKey) {
    setLayers((current) => ({ ...current, [key]: !current[key] }));
  }

  function select(clave: string, source: "mapa" | "gps", fly: boolean) {
    setSelectedClave(clave);
    setSelectionSource(source);
    setMobileSheet("ficha");
    if (fly) apiRef.current?.fitSubcuenca(clave);
  }

  function showExample() {
    const feature = data?.subcuencas.features[0];
    if (!feature) return;
    const { centro_lon: lng, centro_lat: lat } = feature.properties;
    if (lng != null && lat != null) setConsultaPunto({ lng, lat });
    select(feature.properties.clave, "mapa", true);
  }

  async function placePerson(lng: number, lat: number, origen: DetectedLocation["origen"], accuracy: number | null, fly: boolean) {
    if (!data) return;
    const distritos = data.dma334.features.length ? data.dma334 : data.dma;
    const respaldo = data.dma334.features.length ? data.dma : undefined;
    const ubicacion = await detectarSubcuencaYDistrito(lng, lat, data.subcuencas, distritos, respaldo);
    setOrden(ubicacion);
    setDetected({
      lng,
      lat,
      accuracy,
      clave: ubicacion.clave,
      subcuenca: ubicacion.subcuenca,
      distrito: ubicacion.distrito,
      origen,
    });
    setConsultaPunto({ lng, lat });
    if (ubicacion.clave) {
      setLocateStatus("inside");
      setLocateMessage(
        origen === "gps"
          ? `Tu casa está en ${ubicacion.subcuenca}. Distrito ${ubicacion.distrito}.`
          : `Sitio del reporte en ${ubicacion.subcuenca}. Distrito ${ubicacion.distrito}.`,
      );
      select(ubicacion.clave, "gps", fly);
      return;
    }
    setLocateStatus("outside");
    setLocateMessage(
      origen === "gps"
        ? "Tu ubicación está fuera de las subcuencas del programa."
        : "El marcador quedó fuera de las subcuencas. El reporte conserva estas coordenadas.",
    );
    setSelectedClave(null);
    setSelectionSource("gps");
    setMobileSheet("ficha");
    if (fly) apiRef.current?.flyTo(lng, lat, 13);
  }

  async function onMapSelect(clave: string | null, lng: number, lat: number) {
    setConsultaPunto({ lng, lat });
    if (!data) return;
    if (clave) {
      select(clave, "mapa", false);
      return;
    }
    const feature = await findSubcuencaAt(data.subcuencas, lng, lat);
    if (feature) select(feature.properties.clave, "mapa", false);
  }

  async function openReport() {
    if (!detected && selected?.centro_lon != null && selected.centro_lat != null) {
      await placePerson(selected.centro_lon, selected.centro_lat, "ajuste", null, false);
    }
    setReportOpen(true);
  }

  async function locate() {
    if (!data) return;
    if (!navigator.geolocation) {
      setLocateStatus("error");
      setLocateMessage("Este navegador no ofrece ubicación.");
      return;
    }
    setLocateStatus("locating");
    setLocateMessage("Buscando tu ubicación…");
    try {
      const position = await requestPosition();
      const lng = position.coords.longitude;
      const lat = position.coords.latitude;
      const accuracy = Math.round(position.coords.accuracy);
      await placePerson(lng, lat, "gps", accuracy, true);
    } catch (reason) {
      const code = typeof reason === "object" && reason && "code" in reason ? Number(reason.code) : 0;
      if (code === 1) {
        setLocateStatus("denied");
        setLocateMessage("Permiso de ubicación denegado. Actívalo en el navegador para saber en qué subcuenca está tu casa.");
      } else if (code === 3) {
        setLocateStatus("error");
        setLocateMessage("El GPS tardó demasiado. Intenta de nuevo con mejor señal.");
      } else {
        setLocateStatus("error");
        setLocateMessage("No se pudo obtener tu ubicación. Revisa que el GPS esté activo.");
      }
    }
  }

  const reportLat = detected?.lat ?? selected?.centro_lat ?? null;
  const reportLng = detected?.lng ?? selected?.centro_lon ?? null;
  const reportSource = detected?.origen === "gps"
    ? "gps"
    : detected?.origen === "ajuste"
      ? "ajuste"
      : selected?.centro_lat != null
        ? "subcuenca"
        : "none";
  const reportSubcuenca = detected?.subcuenca
    ?? (selected
      ? (selected.nombre === selected.clave ? selected.clave : `${selected.clave} - ${selected.nombre}`)
      : null);
  const reportDistrito = detected?.distrito ?? null;

  const panelProps = {
    basemap,
    onBasemap: setBasemap,
    layers,
    counts,
    onToggle: toggleLayer,
    selected,
    accuracy: selectionSource === "gps" && detected?.origen === "gps" ? detected.accuracy : null,
    pinOrigen: selectionSource === "gps" ? detected?.origen ?? null : null,
    locateMessage,
    distrito: detected && (!selected || detected.clave === selected.clave) ? detected.distrito : null,
    distritoFicha,
    sitio,
    exampleLabel,
    avisos: data?.avisos ?? [],
    sample: data?.muestra ?? false,
    onExample: showExample,
    onClear: () => {
      setSelectedClave(null);
      setSelectionSource(null);
    },
    onCenter: () => apiRef.current?.flyToAcapulco(),
  };

  return (
    <div className="flex h-dvh flex-col bg-papel text-tinta">
      <HeaderBar onOpenLayers={() => setMobileSheet("capas")} />
      <p className="sr-only" aria-live="polite">{locateMessage}</p>
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <WaterMap
            data={data}
            basemap={basemap}
            layers={layers}
            selectedClave={selectedClave}
            userPoint={detected ? { lng: detected.lng, lat: detected.lat } : null}
            onSelect={(clave, lng, lat) => {
              void onMapSelect(clave, lng, lat);
            }}
            onMovePerson={(lng, lat) => {
              void placePerson(lng, lat, "ajuste", null, false);
            }}
            apiRef={apiRef}
          />

          {loading && (
            <p className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-slate-600 shadow">
              Cargando capas…
            </p>
          )}
          {data?.muestra && !loading && (
            <p className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-600 shadow">
              Datos de muestra
            </p>
          )}
          {error && (
            <div className="absolute top-3 right-3 left-3 z-10 rounded-xl border border-amber-200 bg-white p-3 text-sm shadow">
              <p>{error}</p>
              <button
                type="button"
                className="mt-2 font-semibold text-agua"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setReloadKey((value) => value + 1);
                }}
              >
                Reintentar
              </button>
            </div>
          )}

          <OrdenReportePersona
            ubicacion={orden}
            onConfirmarOrden={(ubicacion) => {
              window.open(ubicacion.urlReporte, "_blank", "noopener,noreferrer");
            }}
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-white via-white/95 to-transparent px-3 pt-8 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="pointer-events-auto mx-auto flex w-full max-w-xl flex-col gap-2">
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-slate-700">
                <LegendDot color={vertienteColor(VERTIENTES.bahia)} label="Bahía de Santa Lucía" />
                <LegendDot color={vertienteColor(VERTIENTES.sabana)} label="Sabana–Tres Palos" />
                <LegendDot color={vertienteColor(VERTIENTES.litoral)} label="Puerto Marqués" />
              </div>
              <button
                type="button"
                onClick={locate}
                disabled={!data || locateStatus === "locating"}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-agua px-4 py-3 text-sm font-semibold text-white shadow-lg disabled:opacity-60"
              >
                <LocateFixed size={18} aria-hidden />
                {locateStatus === "locating" ? "Buscando tu ubicación…" : "Ubicar mi casa / colonia (GPS)"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void openReport();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-alerta bg-white px-4 py-3 text-sm font-semibold text-tinta shadow"
              >
                <QrCode size={18} aria-hidden />
                Levantar Reporte Ciudadano (QR)
              </button>
            </div>
          </div>
        </div>

        <aside className="hidden w-[22.5rem] shrink-0 border-l border-slate-200 bg-papel lg:flex">
          <ConsultaPanel mode="dock" tab="ficha" onTab={() => undefined} {...panelProps} />
        </aside>
      </div>

      {mobileSheet && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Cerrar panel" onClick={() => setMobileSheet(null)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-papel shadow-2xl">
            <ConsultaPanel
              mode="sheet"
              tab={mobileSheet}
              onTab={setMobileSheet}
              onClose={() => setMobileSheet(null)}
              {...panelProps}
            />
          </div>
        </div>
      )}

      <ReportModal
        open={reportOpen}
        locating={locateStatus === "locating"}
        lat={reportLat}
        lng={reportLng}
        accuracy={detected?.accuracy ?? null}
        source={reportSource}
        subcuenca={reportSubcuenca}
        distrito={reportDistrito}
        outside={locateStatus === "outside"}
        onClose={() => setReportOpen(false)}
        onLocate={locate}
      />
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} aria-hidden />
      {label}
    </span>
  );
}

function requestPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 15000,
    });
  });
}
