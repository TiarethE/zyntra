import { useEffect, useState } from "react";

/** Enlaces viejos (antes de separar el sitio público del área del personal). */
const ANTIGUAS: Record<string, string> = { panel: "admin", nuevo: "admin/recepcion", envio: "admin/envio", sistema: "admin/sistema" };

export interface Ruta {
  /** Primer tramo: «inicio», «cotizar», «rastrear», «autoservicio» o «admin». */
  nombre: string;
  /** Segundo tramo (guía, sección del área del personal o sucursal del autoservicio). */
  param?: string;
  /** Tercer tramo (guía dentro del área del personal). */
  extra?: string;
}

/** Enrutador por hash (#/rastrear/ZYN-…, #/admin/envio/ZYN-…): enlaces compartibles sin configurar el servidor. */
export function leerRuta(): Ruta {
  let partes = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (partes[0] && ANTIGUAS[partes[0]]) partes = [...ANTIGUAS[partes[0]].split("/"), ...partes.slice(1)];
  const [nombre = "inicio", param, extra] = partes;
  return { nombre, param, extra };
}

export function useRuta() {
  const [ruta, setRuta] = useState(leerRuta);
  useEffect(() => {
    const cambio = () => { setRuta(leerRuta()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", cambio);
    return () => window.removeEventListener("hashchange", cambio);
  }, []);
  return ruta;
}

export const ir = (hash: string) => { location.hash = hash; };
