"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Lock, LogOut, ShieldCheck } from "lucide-react";

const CUENTA_KEY = "jsg_zenit_geoportal_cuenta_v1";
const SESSION_KEY = "jsg_zenit_geoportal_auth_v1";

interface Cuenta {
  usuario: string;
  hash: string;
}

interface Props {
  children: ReactNode;
  email?: string;
}

async function hashClave(usuario: string, clave: string): Promise<string> {
  const data = new TextEncoder().encode(`${usuario}\n${clave}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function leerCuenta(): Cuenta | null {
  try {
    const raw = window.localStorage.getItem(CUENTA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Cuenta>;
    if (typeof parsed.usuario !== "string" || typeof parsed.hash !== "string" || !parsed.usuario || !parsed.hash) {
      return null;
    }
    return { usuario: parsed.usuario, hash: parsed.hash };
  } catch {
    return null;
  }
}

function guardarCuenta(cuenta: Cuenta) {
  window.localStorage.setItem(CUENTA_KEY, JSON.stringify(cuenta));
  window.localStorage.setItem(SESSION_KEY, "granted");
}

export function AccesoPortal({ children, email = "juliosantosgarcia@gmail.com" }: Props) {
  const [autorizado, setAutorizado] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [modo, setModo] = useState<"crear" | "entrar">("crear");
  const [usuario, setUsuario] = useState(email);
  const [clave, setClave] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const revisar = window.setTimeout(() => {
      const cuenta = leerCuenta();
      let sesion = false;
      try {
        sesion = window.localStorage.getItem(SESSION_KEY) === "granted";
      } catch {
        sesion = false;
      }
      if (cuenta && sesion) {
        setAutorizado(true);
      } else if (cuenta) {
        setUsuario(cuenta.usuario);
        setModo("entrar");
      } else {
        setModo("crear");
      }
      setVerificando(false);
    }, 0);
    return () => window.clearTimeout(revisar);
  }, []);

  async function crearCuenta(event: FormEvent) {
    event.preventDefault();
    const nombre = usuario.trim();
    if (!nombre) {
      setError("Escribe un usuario o correo.");
      return;
    }
    if (!clave || !confirmacion) {
      setError("Escribe y confirma la contraseña.");
      return;
    }
    if (clave !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    try {
      guardarCuenta({ usuario: nombre, hash: await hashClave(nombre, clave) });
    } catch {
      setError("No se pudo guardar la cuenta en este navegador.");
      return;
    }
    setClave("");
    setConfirmacion("");
    setError("");
    setUsuario(nombre);
    setAutorizado(true);
  }

  async function iniciarSesion(event: FormEvent) {
    event.preventDefault();
    const cuenta = leerCuenta();
    const nombre = usuario.trim();
    if (!cuenta || nombre !== cuenta.usuario) {
      setError("Usuario o contraseña incorrectos.");
      return;
    }
    try {
      const hash = await hashClave(nombre, clave);
      if (hash !== cuenta.hash) {
        setError("Usuario o contraseña incorrectos.");
        return;
      }
      window.localStorage.setItem(SESSION_KEY, "granted");
    } catch {
      setError("No se pudo validar el acceso en este navegador.");
      return;
    }
    setClave("");
    setError("");
    setAutorizado(true);
  }

  function cerrarAcceso() {
    setAutorizado(false);
    setModo("entrar");
    setClave("");
    setConfirmacion("");
    setError("");
    const cuenta = leerCuenta();
    if (cuenta) setUsuario(cuenta.usuario);
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // La pantalla de acceso vuelve aunque el almacenamiento falle.
    }
  }

  function restablecerAcceso() {
    setModo("crear");
    setClave("");
    setConfirmacion("");
    setError("");
  }

  if (verificando) return null;

  if (!autorizado) {
    const creando = modo === "crear";
    return (
      <div className="flex h-dvh items-center justify-center bg-slate-50 p-4 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">JSG ZENIT · Acceso Restringido</h1>
              <p className="text-xs text-slate-500">{creando ? "Crear cuenta de acceso" : "Iniciar sesión"}</p>
            </div>
          </div>
          <p className="mb-4 text-sm text-slate-600">
            {creando
              ? "Define el usuario y la contraseña de este navegador para consultar el Geoportal Ciudadano de Acapulco."
              : "Ingresa el usuario y la contraseña registrados en este navegador."}
          </p>
          <form onSubmit={creando ? crearCuenta : iniciarSesion} className="space-y-3">
            <div>
              <label htmlFor="usuario-portal" className="mb-1 block text-xs font-semibold tracking-wider text-slate-600 uppercase">
                Usuario o correo
              </label>
              <input
                id="usuario-portal"
                type="text"
                value={usuario}
                onChange={(event) => setUsuario(event.target.value)}
                autoComplete="username"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label htmlFor="clave-portal" className="mb-1 block text-xs font-semibold tracking-wider text-slate-600 uppercase">
                {creando ? "Nueva contraseña" : "Contraseña"}
              </label>
              <input
                id="clave-portal"
                type="password"
                value={clave}
                onChange={(event) => setClave(event.target.value)}
                autoComplete={creando ? "new-password" : "current-password"}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                required
              />
            </div>
            {creando && (
              <div>
                <label htmlFor="confirmar-portal" className="mb-1 block text-xs font-semibold tracking-wider text-slate-600 uppercase">
                  Confirmar contraseña
                </label>
                <input
                  id="confirmar-portal"
                  type="password"
                  value={confirmacion}
                  onChange={(event) => setConfirmacion(event.target.value)}
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                  required
                />
              </div>
            )}
            {error && <p className="text-xs font-medium text-red-600">{error}</p>}
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{creando ? "Crear cuenta y entrar" : "Iniciar sesión"}</span>
            </button>
          </form>
          {!creando && (
            <button
              type="button"
              onClick={restablecerAcceso}
              className="mt-4 block w-full text-center text-xs text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
            >
              ¿Olvidaste tu contraseña? Restablecer acceso
            </button>
          )}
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
