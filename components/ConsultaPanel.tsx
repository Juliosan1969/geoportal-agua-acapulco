import { Map, Satellite } from "lucide-react";
import { LAYER_META, VERTIENTES, vertienteColor } from "@/lib/constants";
import { formatNumero } from "@/lib/format";
import { etiquetaDistancia } from "@/lib/nearby";
import type { BasemapId, Cercania, DistritoFicha, LayerKey, SitioConsulta, SubcuencaProps } from "@/lib/types";

type ConsultaPanelProps = {
  mode: "dock" | "sheet";
  tab: "ficha" | "capas";
  onTab: (tab: "ficha" | "capas") => void;
  onClose?: () => void;
  basemap: BasemapId;
  onBasemap: (basemap: BasemapId) => void;
  layers: Record<LayerKey, boolean>;
  counts: Record<LayerKey, number>;
  onToggle: (key: LayerKey) => void;
  selected: SubcuencaProps | null;
  accuracy: number | null;
  pinOrigen: "gps" | "ajuste" | null;
  locateMessage: string | null;
  distrito: string | null;
  distritoFicha: DistritoFicha | null;
  sitio: SitioConsulta | null;
  exampleLabel: string;
  avisos: string[];
  sample: boolean;
  onExample: () => void;
  onClear: () => void;
  onCenter: () => void;
};

export function ConsultaPanel({
  mode,
  tab,
  onTab,
  onClose,
  basemap,
  onBasemap,
  layers,
  counts,
  onToggle,
  selected,
  accuracy,
  pinOrigen,
  locateMessage,
  distrito,
  distritoFicha,
  sitio,
  exampleLabel,
  avisos,
  sample,
  onExample,
  onClear,
  onCenter,
}: ConsultaPanelProps) {
  const showLayers = mode === "dock" || tab === "capas";
  const showFicha = mode === "dock" || tab === "ficha";

  return (
    <div className={mode === "sheet" ? "flex max-h-[72dvh] flex-col" : "flex h-full min-h-0 flex-col"}>
      {mode === "sheet" && (
        <div className="shrink-0 border-b border-slate-200 px-3 pb-2 pt-2">
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-slate-300" />
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onTab("ficha")}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === "ficha" ? "bg-white text-tinta shadow-sm" : "text-slate-600"}`}
            >
              Ficha
            </button>
            <button
              type="button"
              onClick={() => onTab("capas")}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === "capas" ? "bg-white text-tinta shadow-sm" : "text-slate-600"}`}
            >
              Capas
            </button>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="mt-2 text-sm font-semibold text-agua">
              Cerrar
            </button>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3 sm:px-4">
        {showFicha && (
          <Ficha
            selected={selected}
            accuracy={accuracy}
            pinOrigen={pinOrigen}
            locateMessage={locateMessage}
            distrito={distrito}
            distritoFicha={distritoFicha}
            sitio={sitio}
            exampleLabel={exampleLabel}
            onExample={onExample}
            onClear={onClear}
          />
        )}
        {showLayers && (
          <section aria-label="Capas del mapa">
            <h2 className="text-sm font-semibold text-tinta">Mapa y capas</h2>
            <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                aria-pressed={basemap === "claro"}
                onClick={() => onBasemap("claro")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold ${basemap === "claro" ? "bg-white text-tinta shadow-sm" : "text-slate-600"}`}
              >
                <Map size={16} aria-hidden />
                Mapa claro
              </button>
              <button
                type="button"
                aria-pressed={basemap === "satelite"}
                onClick={() => onBasemap("satelite")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold ${basemap === "satelite" ? "bg-white text-tinta shadow-sm" : "text-slate-600"}`}
              >
                <Satellite size={16} aria-hidden />
                Satélite
              </button>
            </div>

            <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
              {LAYER_META.map((layer) => (
                <li key={layer.key} className="flex items-center gap-3 px-3 py-2.5">
                  <LayerSwatch layer={layer.key} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-tinta">{layer.label}</p>
                    <p className="text-xs text-slate-600">
                      {layer.key === "reforestacion" || counts[layer.key] === 0
                        ? layer.detail
                        : `${counts[layer.key].toLocaleString("es-MX")} en el mapa`}
                    </p>
                  </div>
                  <Switch
                    checked={layers[layer.key]}
                    label={`${layers[layer.key] ? "Ocultar" : "Mostrar"} ${layer.label}`}
                    onClick={() => onToggle(layer.key)}
                  />
                </li>
              ))}
            </ul>

            <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
              <Legend color={vertienteColor(VERTIENTES.bahia)} label={VERTIENTES.bahia} />
              <Legend color={vertienteColor(VERTIENTES.sabana)} label={VERTIENTES.sabana} />
              <Legend color={vertienteColor(VERTIENTES.litoral)} label={VERTIENTES.litoral} />
              <Legend color="#0284C7" label="Presa de gavión" dot />
              <Legend color="#D97706" label="Desarenador" dot />
              <Legend color="#0D9488" label="Planta BIOBOX" dot />
              <Legend color="#0369A1" label="Arroyo principal" />
              <Legend color="#64748B" label="Red secundaria" />
              <Legend color="#0F172A" label="Domicilio o sitio del reporte" dot />
            </ul>

            <button
              type="button"
              onClick={onCenter}
              className="mt-3 w-full rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold text-tinta"
            >
              Centrar en Acapulco
            </button>

            {avisos.length > 0 && (
              <p className="mt-3 text-xs leading-relaxed text-slate-600">{avisos.join(" ")}</p>
            )}
            {sample && (
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Geometrías de muestra en EPSG:4326. Sustituye los archivos de public/data con la exportación de QGIS, sin cambiar los nombres.
              </p>
            )}
            <details className="mt-2 text-xs leading-relaxed text-slate-600">
              <summary className="cursor-pointer font-semibold text-tinta">Campos para la ficha</summary>
              <p className="mt-1">
                clave, nombre, vertiente, poblacion, viviendas, deficit_agua_viv, deficit_agua_pct, deficit_drenaje_viv, deficit_drenaje_pct, rsu_ton_dia, arboles_nativos, area_ha. Si omites gaviones, desarenadores, plantas o DMA, se cuentan con las otras capas.
              </p>
            </details>
          </section>
        )}
      </div>
    </div>
  );
}

function Ficha({
  selected,
  accuracy,
  pinOrigen,
  locateMessage,
  distrito,
  distritoFicha,
  sitio,
  exampleLabel,
  onExample,
  onClear,
}: {
  selected: SubcuencaProps | null;
  accuracy: number | null;
  pinOrigen: "gps" | "ajuste" | null;
  locateMessage: string | null;
  distrito: string | null;
  distritoFicha: DistritoFicha | null;
  sitio: SitioConsulta | null;
  exampleLabel: string;
  onExample: () => void;
  onClear: () => void;
}) {
  if (!selected && !distritoFicha) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">
        <h2 className="text-base font-semibold text-tinta">Ficha ciudadana</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Toca una subcuenca, un arroyo o ubica tu casa para ver el distrito y los totales de la subcuenca.
        </p>
        {locateMessage && <p className="mt-2 text-sm font-medium text-tinta">{locateMessage}</p>}
        {distrito && <p className="mt-2 text-sm text-slate-700">Distrito {distrito}</p>}
        <button type="button" onClick={onExample} className="mt-3 text-sm font-semibold text-agua">
          {exampleLabel}
        </button>
      </section>
    );
  }

  const color = selected ? vertienteColor(selected.vertiente) : "#0284C7";
  const mismaClave = selected ? selected.nombre === selected.clave : false;
  const cobertura = topeVisible(selected?.cobertura_saneamiento_pct ?? null);
  const obrasPluviales = textoObras(selected?.gaviones ?? null, selected?.desarenadores ?? null);

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white" style={{ borderTop: `4px solid ${color}` }}>
      <div className="px-4 py-3">
        <p className="text-xs font-semibold tracking-wide text-agua">Ficha ciudadana</p>
        <div className="mt-0.5 flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold leading-tight text-tinta">
            {selected ? (mismaClave ? selected.clave : selected.nombre) : "Punto consultado"}
          </h2>
          {selected && (
            <button type="button" onClick={onClear} className="shrink-0 text-xs font-semibold text-slate-500">
              Cerrar
            </button>
          )}
        </div>
        {pinOrigen === "gps" && (
          <p className="mt-2 text-sm text-slate-700">
            Tu casa cae en este punto{accuracy != null ? ` (±${accuracy} m)` : ""}. Arrastra el marcador de persona para corregir el sitio.
          </p>
        )}
        {pinOrigen === "ajuste" && (
          <p className="mt-2 text-sm text-slate-700">
            El marcador de persona marca el sitio del reporte. Al moverlo cambian el distrito y la subcuenca.
          </p>
        )}
        {locateMessage && <p className="mt-2 text-sm font-medium text-tinta">{locateMessage}</p>}
      </div>

      <section className="border-t border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-tinta">Distrito hidrométrico</h3>
        {distritoFicha ? (
          <ul className="mt-2 divide-y divide-slate-100">
            <Fila label="Clave del DMA" value={distritoFicha.clave} />
            <Fila label="Población" value={dato(distritoFicha.poblacion)} />
            <Fila label="Viviendas" value={dato(distritoFicha.viviendas)} />
            <Fila label="Área" value={distritoFicha.area_ha == null ? "Sin dato" : `${formatNumero(distritoFicha.area_ha, 2)} ha`} />
            <Fila label="Caudal del distrito" value={litros(distritoFicha.caudal_ls) ?? "Sin dato"} />
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">No hay un distrito hidrométrico en este punto.</p>
        )}
      </section>

      <section className="border-t border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-tinta">Subcuenca · totales</h3>
        {selected ? (
          <div className="mt-2">
            <ul className="divide-y divide-slate-100">
              <Fila label="Clave" value={selected.clave} />
              <Fila label="Vertiente" value={selected.vertiente} />
              <Fila label="Población" value={selected.poblacion == null ? "Sin dato" : formatNumero(selected.poblacion)} />
              <Fila label="Área" value={selected.area_ha == null ? "Sin dato" : `${formatNumero(selected.area_ha, 2)} ha`} />
              <Fila label="Obras pluviales" value={obrasPluviales ?? "Sin dato"} />
              <Fila label="Plantas BIOBOX" value={selected.plantas_biobox == null ? "Sin dato" : formatNumero(selected.plantas_biobox)} />
              {cobertura != null && <Fila label="Cobertura de saneamiento" value={`${formatNumero(cobertura, 1)}%`} />}
            </ul>
            {(selected.deficit_agua_viv != null || selected.deficit_agua_pct != null
              || selected.deficit_drenaje_viv != null || selected.deficit_drenaje_pct != null) && (
              <div className="mt-3 space-y-3">
                {(selected.deficit_agua_viv != null || selected.deficit_agua_pct != null) && (
                  <Deficit label="Déficit de agua" homes={selected.deficit_agua_viv} pct={selected.deficit_agua_pct} />
                )}
                {(selected.deficit_drenaje_viv != null || selected.deficit_drenaje_pct != null) && (
                  <Deficit label="Déficit de drenaje" homes={selected.deficit_drenaje_viv} pct={selected.deficit_drenaje_pct} />
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">Este punto no cae en una subcuenca del programa.</p>
        )}
      </section>

      {sitio && sitio.arroyos.length > 0 && (
        <Cercanas titulo="Arroyos cercanos" items={sitio.arroyos} />
      )}
      {sitio && sitio.red.length > 0 && (
        <Cercanas titulo="Red secundaria cercana" items={sitio.red} />
      )}

      <blockquote className="mx-4 mb-4 rounded-xl bg-teal-50 px-3 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-sanea">Principio rector</p>
        <p className="mt-1 text-base font-semibold text-tinta">Agua consumida, agua pagada</p>
      </blockquote>
    </article>
  );
}

function litros(value: number | null) {
  if (value == null) return null;
  const digits = Math.abs(value - Math.round(value)) < 0.05 ? 0 : 1;
  return `${formatNumero(value, digits)} L/s`;
}

function dato(value: number | null) {
  return value == null ? "Sin dato" : formatNumero(value);
}

function topeVisible(value: number | null) {
  if (value == null) return null;
  return Math.min(100, value);
}

function textoObras(gaviones: number | null, desarenadores: number | null) {
  const partes = [
    gaviones == null ? null : `${formatNumero(gaviones)} gaviones`,
    desarenadores == null ? null : `${formatNumero(desarenadores)} desarenadores`,
  ].filter((parte): parte is string => parte != null);
  return partes.length ? partes.join(" · ") : null;
}

function Fila({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
      <span className="text-slate-700">{label}</span>
      <span className="text-right font-semibold text-tinta">{value}</span>
    </li>
  );
}

function Cercanas({ titulo, items }: { titulo: string; items: Cercania[] }) {
  return (
    <div className="border-t border-slate-100 px-4 py-3">
      <h3 className="text-sm font-semibold text-tinta">{titulo}</h3>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={`${item.id}-${item.distancia_m}`} className="text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold text-tinta">{item.titulo}</span>
              <span className="shrink-0 text-slate-600">{etiquetaDistancia(item.distancia_m)}</span>
            </div>
            {item.detalle && <p className="text-xs text-slate-600">{item.detalle}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Deficit({ label, homes, pct }: { label: string; homes: number | null; pct: number | null }) {
  const width = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-tinta">{label}</span>
        <span className="text-slate-700">
          {homes == null ? "Sin dato" : `${formatNumero(homes)} viv.`}
          {pct != null ? ` · ${formatNumero(pct, 1)}%` : ""}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="h-full rounded-full bg-alerta" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function Switch({ checked, label, onClick }: { checked: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-agua" : "bg-slate-300"}`}
    >
      <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}

function LayerSwatch({ layer }: { layer: LayerKey }) {
  if (layer === "subcuencas") {
    return (
      <span className="flex h-4 w-4 shrink-0 overflow-hidden rounded-sm" aria-hidden>
        <span className="h-full w-1/3 bg-agua" />
        <span className="h-full w-1/3 bg-sanea" />
        <span className="h-full w-1/3 bg-litoral" />
      </span>
    );
  }
  if (layer === "cuencas") return <span className="h-4 w-4 shrink-0 rounded-sm border-2 border-tinta" aria-hidden />;
  if (layer === "arroyos") return <span className="h-1 w-4 shrink-0 rounded-full bg-agua" aria-hidden />;
  if (layer === "red") return <span className="h-0.5 w-4 shrink-0 rounded-full bg-slate-500" aria-hidden />;
  if (layer === "reforestacion") return <span className="h-4 w-4 shrink-0 rounded-sm bg-sanea/70" aria-hidden />;
  if (layer === "dma") return <span className="h-4 w-4 shrink-0 rounded-sm border border-dashed border-slate-500" aria-hidden />;
  if (layer === "dma334") return <span className="h-4 w-4 shrink-0 rounded-sm border border-dashed border-alerta" aria-hidden />;
  if (layer === "obras") return <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white bg-agua shadow" aria-hidden />;
  return <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white bg-sanea shadow" aria-hidden />;
}

function Legend({ color, label, dot = false }: { color: string; label: string; dot?: boolean }) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={dot ? "h-2.5 w-2.5 rounded-full" : "h-2.5 w-4 rounded-sm"}
        style={{ backgroundColor: color }}
        aria-hidden
      />
      {label}
    </li>
  );
}
