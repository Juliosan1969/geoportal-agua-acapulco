import { QrCode, X } from "lucide-react";
import { buildReportUrl } from "@/lib/constants";
import { formatCoord } from "@/lib/format";

type ReportModalProps = {
  open: boolean;
  locating: boolean;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  source: "gps" | "ajuste" | "subcuenca" | "none";
  subcuenca: string | null;
  distrito: string | null;
  outside: boolean;
  onClose: () => void;
  onLocate: () => void;
};

export function ReportModal({
  open,
  locating,
  lat,
  lng,
  accuracy,
  source,
  subcuenca,
  distrito,
  outside,
  onClose,
  onLocate,
}: ReportModalProps) {
  if (!open) return null;
  const href = lat != null && lng != null
    ? buildReportUrl(lat, lng, subcuenca, distrito)
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-3 sm:items-center">
      <button type="button" className="absolute inset-0" aria-label="Cerrar reporte" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reporte-titulo"
        className="relative w-full max-w-md rounded-2xl bg-white p-5 text-tinta shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-alerta text-tinta">
              <QrCode size={20} aria-hidden />
            </span>
            <div>
              <h2 id="reporte-titulo" className="text-lg font-semibold leading-tight">
                Levantar Reporte Ciudadano (QR)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Se abre la plataforma ciudadana con la latitud, la longitud, la subcuenca y el distrito detectados.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-slate-500" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <dl className="mt-4 space-y-2 rounded-xl bg-papel p-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Latitud</dt>
            <dd className="font-semibold">{lat == null ? "Sin dato" : formatCoord(lat)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Longitud</dt>
            <dd className="font-semibold">{lng == null ? "Sin dato" : formatCoord(lng)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Subcuenca</dt>
            <dd className="text-right font-semibold">{subcuenca ?? "Subcuenca por confirmar"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Distrito</dt>
            <dd className="text-right font-semibold">{distrito ?? "Distrito por confirmar"}</dd>
          </div>
        </dl>

        <p className="mt-3 text-sm text-slate-600">
          {source === "gps" && accuracy != null && `Precisión del GPS: ±${accuracy} m. Arrastra el marcador de persona si el domicilio queda desplazado.`}
          {source === "gps" && outside && " Este punto está fuera de las subcuencas. El reporte se envía con las coordenadas del marcador."}
          {source === "ajuste" && " El marcador de persona es el sitio del reporte. Arrástralo para ajustar el domicilio; las coordenadas, la subcuenca y el distrito se actualizan."}
          {source === "subcuenca" && " Se usará el centro de la subcuenca seleccionada. Para reportar tu casa, ubica el GPS o arrastra el marcador de persona."}
          {source === "none" && " Primero hace falta una ubicación: tu GPS o una subcuenca del mapa."}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onLocate}
            disabled={locating}
            className="rounded-full border border-agua px-4 py-3 text-sm font-semibold text-agua disabled:opacity-60"
          >
            {locating ? "Buscando tu ubicación…" : "Ubicar mi casa / colonia (GPS)"}
          </button>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-alerta px-4 py-3 text-center text-sm font-semibold text-tinta"
            >
              Abrir reporte ciudadano
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="rounded-full bg-slate-200 px-4 py-3 text-sm font-semibold text-slate-500"
            >
              Abrir reporte ciudadano
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
