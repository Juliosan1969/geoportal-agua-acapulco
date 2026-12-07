import { Droplets, Layers } from "lucide-react";
import { INDICADORES } from "@/lib/constants";

type HeaderBarProps = {
  onOpenLayers: () => void;
};

export function HeaderBar({ onOpenLayers }: HeaderBarProps) {
  return (
    <header className="z-20 shrink-0 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
      <div className="flex items-start gap-3 px-3 py-2.5 sm:px-4">
        <div className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-agua text-white">
          <Droplets size={20} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-[15px] font-semibold leading-snug text-tinta sm:text-lg">
            JSG ZENIT · El Ciclo del Agua en la Era Digital de Acapulco
          </h1>
          <p className="mt-0.5 text-[13px] text-slate-600 sm:text-sm">
            Acapulco con Método · Sin agua no hay vida
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLayers}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-tinta lg:hidden"
        >
          <Layers size={16} aria-hidden />
          Capas
        </button>
      </div>
      <div
        className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-slate-100 px-3 py-2 text-[13px] font-semibold text-agua sm:px-4"
        aria-label="Indicadores calibrados del municipio"
      >
        {INDICADORES.map((item, index) => (
          <span key={item} className="flex shrink-0 items-center gap-2">
            {index > 0 && <span className="text-slate-300" aria-hidden>|</span>}
            <span>{item}</span>
          </span>
        ))}
      </div>
    </header>
  );
}
