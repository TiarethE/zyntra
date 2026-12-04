import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { EventoVivo } from "./tipos";

type Conexion = "conectando" | "viva" | "caida" | "inactiva";
type Oyente = (ev: EventoVivo) => void;

interface EnVivo {
  conexion: Conexion;
  feed: EventoVivo[];
  /** Momento (ms) en que la conexión confirmó estar viva o llegó el último evento. */
  ultimaSenal: number | null;
  escuchar: (fn: Oyente) => () => void;
}

const Contexto = createContext<EnVivo | null>(null);

/** Una sola conexión WebSocket para toda la app (suscriptor TransmisorEnVivo).
 *  El personal se conecta con su token y recibe todo; un cliente, con su guía y recibe solo esa. */
export function ProveedorEnVivo({ children, token, guia }: { children: ReactNode; token?: string | null; guia?: string }) {
  const [conexion, setConexion] = useState<Conexion>("conectando");
  const [feed, setFeed] = useState<EventoVivo[]>([]);
  const [ultimaSenal, setUltimaSenal] = useState<number | null>(null);
  const oyentes = useRef(new Set<Oyente>());

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reintento: ReturnType<typeof setTimeout>;
    let vivo = true;
    const consulta = token ? `token=${encodeURIComponent(token)}` : guia ? `guia=${encodeURIComponent(guia)}` : null;
    if (!consulta) { setConexion("inactiva"); return; }
    setConexion("conectando"); setFeed([]);
    const conectar = () => {
      ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?${consulta}`);
      ws.onopen = () => { setConexion("viva"); setUltimaSenal(Date.now()); };
      ws.onclose = () => {
        if (!vivo) return;
        setConexion("caida");
        reintento = setTimeout(conectar, 2000);
      };
      ws.onmessage = (msg) => {
        const ev: EventoVivo = JSON.parse(msg.data);
        setUltimaSenal(Date.now());
        setFeed((f) => [ev, ...f].slice(0, 30));
        oyentes.current.forEach((fn) => fn(ev));
      };
    };
    conectar();
    return () => { vivo = false; clearTimeout(reintento); ws?.close(); };
  }, [token, guia]);

  const escuchar = (fn: Oyente) => {
    oyentes.current.add(fn);
    return () => { oyentes.current.delete(fn); };
  };

  return <Contexto.Provider value={{ conexion, feed, ultimaSenal, escuchar }}>{children}</Contexto.Provider>;
}

export function useEnVivo() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useEnVivo fuera de ProveedorEnVivo");
  return c;
}

/** Ejecuta `fn` con cada evento en vivo mientras el componente esté montado. */
export function useEventos(fn: Oyente) {
  const { escuchar } = useEnVivo();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => escuchar((ev) => ref.current(ev)), []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Re-renderiza cada `ms` para textos relativos («hace 12 s»). */
export function useReloj(ms = 1000) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return ahora;
}
