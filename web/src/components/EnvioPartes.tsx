import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Mail } from "lucide-react";
import { CLASE_ESTADO, ETAPAS, fecha } from "@/lib/formato";
import type { Detalle, Estado } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Insignia } from "./Comun";
import { Vacio, Vehiculo } from "./Ilustraciones";

export function CabeceraEnvio({ d }: { d: Detalle }) {
  const destino = d.tipo === "internacional" ? `${d.destino}, ${d.pais_destino}` : d.destino;
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-5">
      <div className="flex items-center gap-4">
        <div className="grid grid-cols-1 size-14 place-items-center rounded-xl bg-muted"><Vehiculo tipo={d.tipo} className="h-8 w-12" /></div>
        <div>
          <div className="text-sm font-semibold text-muted-foreground capitalize">Envío {d.tipo}</div>
          <div className="guia text-2xl">{d.guia}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            {d.sucursal_origen}<ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />{destino}
          </div>
        </div>
      </div>
      <div className="text-right">
        <Insignia estado={d.estado} className="text-sm" />
        <div className="mt-1.5 text-sm text-muted-foreground">Último movimiento: {fecha(d.ultimo_movimiento)}</div>
      </div>
    </div>
  );
}

/** Barra de etapas del recorrido del tipo de envío. */
export function Progreso({ d }: { d: Detalle }) {
  if (d.estado === "Cancelado") return <p className="px-5 pb-5 font-semibold text-destructive">Envío cancelado</p>;
  const etapas = ETAPAS[d.tipo];
  const recorridos = new Set(d.rastreo.map((r) => r.estado));
  const actual = etapas.indexOf(d.estado);
  return (
    <ol className="grid grid-cols-1 px-5 pb-5" style={{ gridTemplateColumns: `repeat(${etapas.length}, minmax(0,1fr))` }}>
      {etapas.map((e, i) => {
        const hecha = e === "Entregado" ? d.estado === "Entregado" : i < actual && (e !== "Retenido en aduana" || recorridos.has(e));
        const enCurso = e === d.estado && d.estado !== "Entregado";
        return (
          <li key={e} className="relative flex flex-col items-center gap-2 text-center text-sm" aria-current={enCurso ? "step" : undefined}>
            {i > 0 && (
              <span className="absolute top-3.5 right-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-muted">
                <motion.span className="block h-full rounded-full bg-primary" initial={false} animate={{ width: i <= actual ? "100%" : "0%" }} transition={{ duration: 0.6, delay: i * 0.08 }} />
              </span>
            )}
            <span className={cn("relative z-10 grid size-7 place-items-center rounded-full border-2 bg-card",
              hecha ? "border-primary bg-primary text-primary-foreground" : enCurso ? (e === "Retenido en aduana" ? "border-alerta text-alerta" : "border-primary text-primary") : "border-border text-muted-foreground")}>
              {hecha ? <Check className="size-4" /> : enCurso ? <span className="pulso relative size-2.5 rounded-full bg-current" /> : null}
            </span>
            <span className={cn("font-medium", hecha || enCurso ? "text-foreground" : "text-muted-foreground")}>{e}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function LineaTiempo({ d }: { d: Detalle }) {
  const quieto = useReducedMotion();
  return (
    <ol className="relative ml-2 border-l-2 border-border">
      <AnimatePresence initial={false}>
        {[...d.rastreo].reverse().map((r, i) => (
          <motion.li key={r.hora + r.estado} layout initial={quieto ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
            className="relative pb-5 pl-6 last:pb-0">
            <span className={cn("absolute top-1 -left-[9px] size-4 rounded-full border-2 border-card", i === 0 ? "bg-primary" : "bg-muted-foreground/40")} aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-2 font-semibold">{r.descripcion || "Registrado en sucursal"} <Insignia estado={r.estado} /></div>
            {(r.lugar || r.responsable) && (
              <div className="text-sm text-muted-foreground">{[r.lugar, r.responsable && `Repartidor: ${r.responsable}`].filter(Boolean).join(" · ")}</div>
            )}
            <div className="text-sm text-muted-foreground">{fecha(r.hora)}</div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

export function Mensajes({ d }: { d: Detalle }) {
  if (!d.notificaciones.length) return <Vacio texto="Todavía no se han enviado avisos. Se envía uno con cada cambio de estado." className="py-4" />;
  return (
    <ul className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {[...d.notificaciones].reverse().map((m) => (
          <motion.li key={m} layout initial={{ opacity: 0, y: -10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            className="flex gap-3 rounded-lg bg-muted p-3">
            <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div><div className="text-xs text-muted-foreground">Para {d.cliente.email}</div><div className="text-sm">{m}</div></div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/* ---------- Máquina de estados interactiva (patrón State) ---------- */
const NODOS: Record<Estado, [number, number]> = {
  "Registrado": [80, 116], "En tránsito": [250, 116], "Retenido en aduana": [250, 34],
  "En reparto": [420, 116], "Entregado": [580, 116], "Cancelado": [80, 198],
};
const ARISTAS: [Estado, Estado][] = [
  ["Registrado", "En tránsito"], ["Registrado", "Cancelado"], ["En tránsito", "En reparto"],
  ["En tránsito", "Retenido en aduana"], ["Retenido en aduana", "En tránsito"], ["En reparto", "Entregado"],
];
const W = 136, H = 40;

function borde(a: [number, number], b: [number, number]) {
  // Punto donde la línea centro→centro cruza el rectángulo del nodo b.
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(Math.abs((W / 2 + 4) / (dx || 1e-6)), Math.abs((H / 2 + 4) / (dy || 1e-6)));
  return [b[0] - dx * t, b[1] - dy * t];
}

/**
 * Diagrama vivo del patrón State. Cada estado es una clase; las flechas son
 * sus destinos. Las que el estado actual permite se pueden presionar.
 */
export function MaquinaEstados({ d, onMover, ocupado }: { d: Detalle; onMover: (e: Estado) => void; ocupado?: boolean }) {
  const recorridos = new Set(d.rastreo.map((r) => r.estado));
  const permitido = new Set(d.siguientes);
  const sinAduana = d.tipo !== "internacional";
  return (
    <svg viewBox="0 0 660 230" className="h-auto w-full min-w-[520px]" role="group" aria-label="Máquina de estados del envío">
      <defs>
        <marker id="punta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="context-stroke" />
        </marker>
      </defs>
      {ARISTAS.map(([de, a]) => {
        const p1 = NODOS[de], p2 = NODOS[a];
        const vuelta = de === "Retenido en aduana";
        const off = de === "En tránsito" && a === "Retenido en aduana" ? -22 : vuelta ? 22 : 0;
        const ini = [p1[0] + off, p1[1]] as [number, number], fin = [p2[0] + off, p2[1]] as [number, number];
        const [x2, y2] = borde(ini, fin);
        const [x1, y1] = borde(fin, ini);
        const activa = de === d.estado && permitido.has(a);
        const hecha = recorridos.has(de) && recorridos.has(a) && !(de === "Registrado" && a === "Cancelado" && d.estado !== "Cancelado");
        const atenuada = sinAduana && (a === "Retenido en aduana" || de === "Retenido en aduana");
        return (
          <line key={de + a} x1={x1} y1={y1} x2={x2} y2={y2} markerEnd="url(#punta)"
            stroke={activa ? "var(--accent)" : hecha ? "var(--primary)" : "var(--border)"}
            strokeWidth={activa ? 3 : 2} strokeDasharray={activa ? "6 5" : atenuada ? "2 5" : undefined}
            opacity={atenuada ? 0.5 : 1}>
            {activa && <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />}
          </line>
        );
      })}
      {(Object.keys(NODOS) as Estado[]).map((e) => {
        const [x, y] = NODOS[e];
        const actual = e === d.estado;
        const puede = permitido.has(e) && !ocupado;
        const visto = recorridos.has(e);
        const atenuado = sinAduana && e === "Retenido en aduana";
        const contenido = (
          <>
            {actual && <rect x={x - W / 2 - 5} y={y - H / 2 - 5} width={W + 10} height={H + 10} rx="14" fill="var(--primary)" opacity=".18"><animate attributeName="opacity" values=".25;.05;.25" dur="2s" repeatCount="indefinite" /></rect>}
            <rect x={x - W / 2} y={y - H / 2} width={W} height={H} rx="10"
              fill={actual ? "var(--primary)" : puede ? "color-mix(in oklch, var(--accent) 18%, var(--card))" : "var(--card)"}
              stroke={actual ? "var(--primary)" : puede ? "var(--accent)" : visto ? "var(--primary)" : atenuado ? "var(--muted-foreground)" : "var(--border)"}
              strokeWidth={puede ? 2.5 : 1.5} strokeDasharray={atenuado ? "3 4" : undefined} opacity={atenuado ? 0.55 : 1} />
            <text x={x} y={y - 2} textAnchor="middle" fontSize="13" fontWeight="700" fill={actual ? "var(--primary-foreground)" : "var(--foreground)"} opacity={atenuado ? 0.6 : 1}>{e}</text>
            <text x={x} y={y + 13} textAnchor="middle" fontSize="10" fontFamily="ui-monospace, monospace" fill={actual ? "var(--primary-foreground)" : "var(--muted-foreground)"} opacity={atenuado ? 0.6 : 0.9}>{CLASE_ESTADO[e]}</text>
          </>
        );
        return puede ? (
          <g key={e} role="button" tabIndex={0} aria-label={`Mover a ${e}`} className="cursor-pointer outline-none [&:focus-visible>rect:nth-of-type(1)]:stroke-ring"
            onClick={() => onMover(e)} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onMover(e); } }}>
            {contenido}
          </g>
        ) : <g key={e}>{contenido}</g>;
      })}
      {sinAduana && <text x="250" y="72" textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">solo internacionales</text>}
    </svg>
  );
}
