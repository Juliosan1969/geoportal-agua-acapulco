"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, MapPin, UserCheck } from "lucide-react";
import type { UbicacionDetectada } from "@/lib/geoUtils";

interface Props {
  ubicacion: UbicacionDetectada | null;
  autoAbrir?: boolean;
  onConfirmarOrden: (u: UbicacionDetectada) => void;
}

export function OrdenReportePersona({ ubicacion, autoAbrir = false, onConfirmarOrden }: Props) {
  const abierta = useRef<string | null>(null);

  useEffect(() => {
    if (!autoAbrir || !ubicacion) return;
    if (abierta.current === ubicacion.urlReporte) return;
    abierta.current = ubicacion.urlReporte;
    onConfirmarOrden(ubicacion);
  }, [autoAbrir, ubicacion, onConfirmarOrden]);

  if (!ubicacion) return null;

  return (
    <div className="absolute right-3 bottom-[12.75rem] left-3 z-30 rounded-2xl border border-sky-200 bg-white/95 p-4 text-slate-900 shadow-xl backdrop-blur lg:right-4 lg:left-auto lg:w-[410px]">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white shadow">
          <UserCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wider text-sky-700 uppercase">
            Señalizador ubicado · Orden de reporte lista
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-slate-900">
            Subcuenca: <span className="font-bold text-sky-900">{ubicacion.subcuenca}</span>
          </p>
          <p className="truncate text-sm font-semibold text-slate-900">
            Distrito: <span className="font-bold text-teal-800">{ubicacion.distrito}</span>
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {ubicacion.lat.toFixed(5)}, {ubicacion.lng.toFixed(5)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onConfirmarOrden(ubicacion)}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700 active:scale-[0.99]"
        >
          <span>Generar reporte ahora</span>
          <ExternalLink className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
