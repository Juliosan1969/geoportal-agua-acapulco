"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Lock, LogOut, ShieldCheck } from "lucide-react";

const STORAGE_KEY = "jsg_zenit_geoportal_auth_v1";
const CLAVE_ESPERADA = process.env.NEXT_PUBLIC_PORTAL_ACCESS_KEY || "";

interface Props {
  children: ReactNode;
  email?: string;
}

export function AccesoPortal({ children, email = "juliosantosgarcia@gmail.com" }: Props) {
  const [autorizado, setAutorizado] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [claveInput, setClaveInput] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const revisar = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(STORAGE_KEY) === "granted") setAutorizado(true);
      } catch {
        // El navegador puede bloquear el almacenamiento.
      }
      setVerificando(false);
    }, 0);
    return () => window.clearTimeout(revisar);
  }, []);

  function manejarAcceso(event: FormEvent) {
    event.preventDefault();
    if (claveInput.trim() === CLAVE_ESPERADA) {
      setError("");
      setAutorizado(true);
      try {
        window.localStorage.setItem(STORAGE_KEY, "granted");
      } catch {
        // El acceso de esta visita sigue abierto aunque no se pueda guardar.
      }
      return;
    }
    setError("Contraseña incorrecta. Verifica la clave configurada.");
  }

  function cerrarAcceso() {
    setAutorizado(false);
    setClaveInput("");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // La pantalla de acceso vuelve aunque el almacenamiento falle.
    }
  }

  if (verificando) return null;

  if (!autorizado) {
    return (
      <div className="flex h-dvh items-center justify-center bg-slate-50 p-4 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">JSG ZENIT · Acceso Restringido</h1>
              <p className="text-xs text-slate-500">Cuenta vinculada: {email}</p>
            </div>
          </div>
          <p className="mb-4 text-sm text-slate-600">
            Ingresa la contraseña para consultar el Geoportal Ciudadano de Acapulco.
          </p>
          <form onSubmit={manejarAcceso} className="space-y-3">
            <div>
              <label htmlFor="clave-portal" className="mb-1 block text-xs font-semibold tracking-wider text-slate-600 uppercase">
                Contraseña de acceso
              </label>
              <input
                id="clave-portal"
                type="password"
                value={claveInput}
                onChange={(event) => setClaveInput(event.target.value)}
                placeholder="Escribe tu contraseña"
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                required
              />
            </div>
            {error && <p className="text-xs font-medium text-red-600">{error}</p>}
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Entrar al Geoportal</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-dvh">
      <div className="fixed top-[4.75rem] right-3 z-40 lg:top-3">
        <button
          type="button"
          onClick={cerrarAcceso}
          title="Bloquear / Cerrar acceso"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow hover:bg-slate-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Bloquear</span>
        </button>
      </div>
      {children}
    </div>
  );
}
