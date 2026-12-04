/* Tonos de la paleta extendida. Clases completas para que Tailwind las encuentre al compilar. */
import type { TipoEnvio } from "./tipos";

export interface Tono { texto: string; fondo: string; borde: string; solido: string; brillo: string }

export const TONOS = {
  turquesa: { texto: "text-primary", fondo: "bg-turquesa-suave", borde: "border-primary", solido: "bg-primary", brillo: "bg-turquesa" },
  naranja: { texto: "text-naranja", fondo: "bg-naranja-suave", borde: "border-accent", solido: "bg-accent", brillo: "bg-accent" },
  violeta: { texto: "text-violeta", fondo: "bg-violeta-suave", borde: "border-violeta", solido: "bg-violeta", brillo: "bg-violeta" },
  cielo: { texto: "text-cielo", fondo: "bg-cielo-suave", borde: "border-cielo", solido: "bg-cielo", brillo: "bg-cielo" },
  coral: { texto: "text-coral", fondo: "bg-coral-suave", borde: "border-coral", solido: "bg-coral", brillo: "bg-coral" },
  verde: { texto: "text-ok", fondo: "bg-ok-suave", borde: "border-ok", solido: "bg-ok", brillo: "bg-ok" },
} satisfies Record<string, Tono>;

/** Cada tipo de envío tiene su color en todo el sitio (igual que en el mapa). */
export const TONO_TIPO: Record<TipoEnvio, Tono> = { nacional: TONOS.turquesa, express: TONOS.naranja, internacional: TONOS.violeta };
