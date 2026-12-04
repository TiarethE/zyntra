import type { Estado, TipoEnvio } from "./tipos";

export const lempiras = (m: number | string) =>
  "L " + Number(m).toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-HN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function haceCuanto(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "justo ahora";
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  return m < 60 ? `hace ${m} min` : `hace ${Math.round(m / 60)} h`;
}

export const ETAPAS: Record<TipoEnvio, Estado[]> = {
  nacional: ["Registrado", "En tránsito", "En reparto", "Entregado"],
  express: ["Registrado", "En tránsito", "En reparto", "Entregado"],
  internacional: ["Registrado", "En tránsito", "Retenido en aduana", "En reparto", "Entregado"],
};

/** Nombre de la clase State que representa cada estado. */
export const CLASE_ESTADO: Record<Estado, string> = {
  "Registrado": "Registrado", "En tránsito": "EnTransito", "Retenido en aduana": "RetenidoEnAduana",
  "En reparto": "EnReparto", "Entregado": "Entregado", "Cancelado": "Cancelado",
};

export const VERBO: Partial<Record<Estado, string>> = {
  "En tránsito": "Enviar a tránsito", "Retenido en aduana": "Retener en aduana",
  "En reparto": "Sacar a reparto", "Entregado": "Marcar entregado", "Cancelado": "Cancelar envío",
};

export const TEXTO_TIPO: Record<TipoEnvio, string> = {
  nacional: "Entrega en cualquier ciudad de Honduras.",
  express: "Entrega rápida dentro de Honduras. Hasta 30 kg.",
  internacional: "Al extranjero. Pasa por aduana y exige valor declarado.",
};

export const esFinal = (e: Estado) => e === "Entregado" || e === "Cancelado";
