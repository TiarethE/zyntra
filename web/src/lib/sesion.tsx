/* Sesión del personal: el token vive en sessionStorage (se borra al cerrar la pestaña). */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, usarToken } from "./api";
import type { Perfil } from "./tipos";

const CLAVE = "zyntra-sesion";
const leer = () => { try { return sessionStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (t: string | null) => { try { if (t) sessionStorage.setItem(CLAVE, t); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };

interface Sesion {
  perfil: Perfil | null;
  token: string | null;
  /** Mientras se confirma un token guardado. */
  revisando: boolean;
  entrar: (email: string, contrasena: string) => Promise<void>;
  salir: () => Promise<void>;
}
const Contexto = createContext<Sesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => { const t = leer(); usarToken(t); return t; });
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [revisando, setRevisando] = useState(!!token);

  const olvidar = useCallback(() => { usarToken(null); guardar(null); setToken(null); setPerfil(null); }, []);

  useEffect(() => {
    if (!token) { setRevisando(false); return; }
    api<Perfil>("/api/sesion").then(setPerfil).catch(olvidar).finally(() => setRevisando(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    window.addEventListener("zyntra:sesion-vencida", olvidar);
    return () => window.removeEventListener("zyntra:sesion-vencida", olvidar);
  }, [olvidar]);

  const entrar = async (email: string, contrasena: string) => {
    const r = await api<Perfil & { token: string }>("/api/sesion", { method: "POST", body: { email, contrasena } });
    usarToken(r.token); guardar(r.token); setToken(r.token);
    const { token: _t, ...p } = r; // eslint-disable-line @typescript-eslint/no-unused-vars
    setPerfil(p);
  };
  const salir = async () => { await api("/api/sesion", { method: "DELETE" }).catch(() => {}); olvidar(); };

  return <Contexto.Provider value={{ perfil, token, revisando, entrar, salir }}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const s = useContext(Contexto);
  if (!s) throw new Error("useSesion fuera de ProveedorSesion");
  return s;
}
