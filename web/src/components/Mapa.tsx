/* Mapa de Honduras con la red de Zyntra. SVG propio: no necesita internet. */
import type React from "react";
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as PE } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ArrowRight, Layers, Locate, Minus, Plus, RotateCcw } from "lucide-react";
import type { Estado, Resumen, TipoEnvio } from "@/lib/tipos";
import { esFinal, lempiras } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { Insignia } from "./Comun";
import { Vehiculo } from "./Ilustraciones";
import { Menu, MenuCheckbox, MenuContent, MenuEtiqueta, MenuItem, MenuSeparador, MenuTrigger } from "./ui/dropdown-menu";
import { Tooltip } from "./ui/tooltip";

const ANCHO = 680, ALTO = 400;
type P = [number, number];
const pt = (lon: number, lat: number): P => [(lon + 89.6) * 100, (16.75 - lat) * 100];

// Contorno simplificado del país (lon, lat), de oeste a este por la costa norte.
const CONTORNO: P[] = [
  [-89.35, 14.42], [-89.2, 14.85], [-88.95, 15.05], [-88.65, 15.35], [-88.2, 15.72],
  [-87.95, 15.85], [-87.6, 15.8], [-87.25, 15.75], [-86.8, 15.78], [-86.35, 15.8],
  [-86.0, 15.95], [-85.5, 15.97], [-84.9, 15.86], [-84.3, 15.83], [-83.75, 15.4],
  [-83.15, 15.0], [-83.6, 14.9], [-84.5, 14.6], [-85.15, 14.3], [-85.75, 13.95],
  [-86.1, 14.05], [-86.7, 13.75], [-86.8, 13.3], [-87.3, 12.98], [-87.6, 13.12],
  [-87.8, 13.4], [-88.4, 13.85], [-88.85, 14.1], [-89.15, 14.35],
];
const ISLAS: [number, number, number, number][] = [[-86.53, 16.35, 18, 4], [-86.9, 16.1, 7, 3], [-85.88, 16.46, 7, 3]];
const trazo = (ps: P[], cerrar = true) => "M" + ps.map(([lo, la]) => pt(lo, la).map((n) => n.toFixed(1)).join(" ")).join("L") + (cerrar ? "Z" : "");
const CONTORNO_D = trazo(CONTORNO);

// Países vecinos (aprox.), comparten los mismos puntos de frontera para no dejar huecos.
const VECINOS_D = [
  // Guatemala, Belice y El Salvador
  trazo([[-88.2, 15.72], [-88.6, 15.7], [-88.9, 15.9], [-88.6, 16.3], [-88.35, 17.4], [-90.6, 17.4], [-90.6, 13.55], [-89.6, 13.5],
    [-89.0, 13.45], [-88.3, 13.2], [-87.9, 13.17], [-87.8, 13.4], [-88.4, 13.85], [-88.85, 14.1], [-89.15, 14.35], [-89.35, 14.42],
    [-89.2, 14.85], [-88.95, 15.05], [-88.65, 15.35]]),
  // Nicaragua
  trazo([[-87.3, 12.98], [-86.8, 13.3], [-86.7, 13.75], [-86.1, 14.05], [-85.75, 13.95], [-85.15, 14.3], [-84.5, 14.6], [-83.6, 14.9],
    [-83.15, 15.0], [-83.3, 14.5], [-83.4, 14.0], [-83.5, 13.4], [-83.55, 12.0], [-87.55, 12.0], [-87.69, 12.92]]),
];
/** Curva suave que pasa cerca de los puntos (cuadráticas por los puntos medios). */
function suave(ps: P[], cerrar = false) {
  const m = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const f = (q: P) => q.map((n) => n.toFixed(1)).join(" ");
  if (cerrar) {
    let d = "M" + f(m(ps[ps.length - 1], ps[0]));
    ps.forEach((q, i) => { d += "Q" + f(q) + " " + f(m(q, ps[(i + 1) % ps.length])); });
    return d + "Z";
  }
  let d = "M" + f(ps[0]);
  for (let i = 1; i < ps.length - 1; i++) d += "Q" + f(ps[i]) + " " + f(m(ps[i], ps[i + 1]));
  return d + "L" + f(ps[ps.length - 1]);
}
/** Curva de nivel irregular alrededor de un centro (determinista: siempre igual). */
function nivel(x: number, y: number, rx: number, ry: number, semilla: number) {
  const ps: P[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 1 + 0.13 * Math.sin(3 * a + semilla) + 0.07 * Math.sin(5 * a + semilla * 2.3);
    ps.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]);
  }
  return suave(ps, true);
}
// Ríos principales: Ulúa, Aguán y Patuca.
const RIOS_D = ([
  [[-87.72, 14.42], [-87.86, 14.62], [-88.02, 14.88], [-87.94, 15.12], [-87.98, 15.42], [-87.84, 15.62], [-87.76, 15.81]],
  [[-87.0, 15.25], [-86.7, 15.4], [-86.38, 15.43], [-86.1, 15.6], [-85.92, 15.7], [-85.76, 15.93]],
  [[-86.66, 14.3], [-86.25, 14.42], [-85.9, 14.38], [-85.6, 14.62], [-85.2, 14.8], [-85.0, 15.12], [-84.66, 15.34], [-84.5, 15.6], [-84.34, 15.8]],
] as P[][]).map((r) => suave(r.map(([lo, la]) => pt(lo, la))));
// Zonas altas (lon, lat, radio x, radio y, giro): se dibujan como curvas de nivel.
const MONTANAS: [number, number, number, number, number][] = [
  [-88.72, 14.72, 34, 22, -25], [-87.55, 14.4, 46, 26, -15], [-86.95, 14.62, 30, 16, 10], [-85.85, 14.98, 52, 20, -28], [-86.88, 15.6, 30, 9, -4],
];

/** Sucursales (hub) y ciudades que reconoce el mapa en las direcciones. */
export const CIUDADES: Record<string, { p: P; claves: string[]; hub?: boolean; sede?: boolean }> = {
  "Tegucigalpa": { p: pt(-87.21, 14.07), claves: ["tegucigalpa", "comayagüela", "comayaguela", "kennedy"], hub: true, sede: true },
  "San Pedro Sula": { p: pt(-88.03, 15.5), claves: ["san pedro"], hub: true },
  "La Ceiba": { p: pt(-86.79, 15.76), claves: ["ceiba"], hub: true },
  "Choluteca": { p: pt(-87.19, 13.3), claves: ["choluteca"], hub: true },
  "Comayagua": { p: pt(-87.64, 14.45), claves: ["comayagua "] },
  "Santa Rosa de Copán": { p: pt(-88.78, 14.77), claves: ["copán", "copan"] },
  "Juticalpa": { p: pt(-86.22, 14.66), claves: ["juticalpa", "olancho"] },
  "Danlí": { p: pt(-86.57, 14.03), claves: ["danlí", "danli"] },
  "Roatán": { p: pt(-86.53, 16.33), claves: ["roatán", "roatan"] },
};
export const HUBS = Object.keys(CIUDADES).filter((c) => CIUDADES[c].hub);

// Hacia dónde sale del mapa un envío internacional.
const SALIDAS = {
  norte: { p: [300, 14] as P, texto: "Norteamérica y Europa", paises: ["estados unidos", "canadá", "canada", "españa", "espana", "méxico", "mexico"] },
  oeste: { p: [10, 190] as P, texto: "Guatemala", paises: ["guatemala", "belice"] },
  suroeste: { p: [40, 360] as P, texto: "El Salvador", paises: ["el salvador"] },
  sureste: { p: [640, 380] as P, texto: "Nicaragua y Sudamérica", paises: [] as string[] },
};

function ciudadDe(texto: string | undefined, porDefecto: string) {
  const t = ` ${String(texto || "").toLowerCase()} `;
  for (const [nombre, c] of Object.entries(CIUDADES)) if (c.claves.some((k) => t.includes(k))) return nombre;
  return porDefecto;
}
function salidaDe(pais: string) {
  const t = String(pais || "").toLowerCase();
  for (const s of Object.values(SALIDAS)) if (s.paises.some((p) => t.includes(p))) return s;
  return SALIDAS.sureste;
}

export interface Tramo { a: P; b: P; origen: string; destino: string; salida?: (typeof SALIDAS)[keyof typeof SALIDAS] }
type EnvioMapa = Pick<Resumen, "guia" | "tipo" | "estado" | "origen" | "destino" | "pais_destino">;

export function tramo(e: EnvioMapa): Tramo {
  const origen = ciudadDe(e.origen, "Tegucigalpa");
  if (e.tipo === "internacional") {
    const s = salidaDe(e.pais_destino);
    return { a: CIUDADES[origen].p, b: s.p, origen, destino: e.pais_destino, salida: s };
  }
  let destino = ciudadDe(e.destino, origen === "Tegucigalpa" ? "San Pedro Sula" : "Tegucigalpa");
  if (destino === origen) destino = origen === "Tegucigalpa" ? "San Pedro Sula" : "Tegucigalpa";
  return { a: CIUDADES[origen].p, b: CIUDADES[destino].p, origen, destino };
}

/* Las rutas son curvas cuadráticas: un punto de control desplazado del centro. */
function control([x1, y1]: P, [x2, y2]: P, k = 0.22): P {
  return [(x1 + x2) / 2 - (y2 - y1) * k, (y1 + y2) / 2 + (x2 - x1) * k];
}
function curva(a: P, b: P) {
  const c = control(a, b);
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
}
function puntoEn(a: P, b: P, t: number): P {
  const c = control(a, b), u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}

const AVANCE: Record<Estado, number> = {
  "Registrado": 0, "En tránsito": 0.45, "Retenido en aduana": 0.72, "En reparto": 0.86, "Entregado": 1, "Cancelado": 0,
};
/** Dónde está un envío sobre su ruta, según su estado. */
export function posicion(e: EnvioMapa): P {
  const t = tramo(e);
  return puntoEn(t.a, t.b, Math.min(0.94, Math.max(0.08, AVANCE[e.estado as Estado] ?? 0)));
}

/** En pantallas chicas el mapa se encoge; esto agranda textos y marcadores para que se sigan leyendo. */
function useFactorPantalla() {
  const ref = useRef<SVGSVGElement>(null);
  const [f, setF] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setF(Math.min(1.9, Math.max(1, 560 / e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, f] as const;
}

export interface Capas { rutas: boolean; flujo: boolean; ciudades: boolean; etiquetas: boolean; reticula: boolean }
export const CAPAS_INICIALES: Capas = { rutas: true, flujo: true, ciudades: true, etiquetas: true, reticula: true };

function Base({ capas = CAPAS_INICIALES, hub, k = 1, sinNombre = [] }: { capas?: Capas; hub?: string | null; k?: number; sinNombre?: string[] }) {
  const id = useId();
  return (
    <>
      <defs>
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" className="m-punto" /></pattern>
        <clipPath id={id + "pais"}><path d={CONTORNO_D} /></clipPath>
        <radialGradient id={id + "alto"}><stop offset="0" className="m-alto-c" /><stop offset="1" className="m-alto-b" /></radialGradient>
      </defs>
      <rect x="-400" y="-400" width={ANCHO + 800} height={ALTO + 800} className="m-mar" />
      <rect x="-400" y="-400" width={ANCHO + 800} height={ALTO + 800} fill={`url(#${id})`} />
      {/* Líneas de costa, como en las cartas náuticas */}
      <g className="m-costa" aria-hidden="true">
        {[3, 2, 1].map((n) => (
          <g key={n} className={"n" + n}>
            <path d={CONTORNO_D} />
            {VECINOS_D.map((d, i) => <path key={i} d={d} />)}
          </g>
        ))}
      </g>
      {VECINOS_D.map((d, i) => <path key={i} d={d} className="m-vecino" />)}
      {capas.reticula && (<>
        {[13, 14, 15, 16].map((lat) => {
          const y = pt(0, lat)[1];
          return (<g key={lat}><line x1="0" x2={ANCHO} y1={y} y2={y} className="m-reticula" /><text x="6" y={y - 4} className="m-coord">{lat}°N</text></g>);
        })}
        {[-89, -88, -87, -86, -85, -84].map((lon) => {
          const x = pt(lon, 0)[0];
          return (<g key={lon}><line x1={x} x2={x} y1="0" y2={ALTO} className="m-reticula" /><text x={x + 4} y={ALTO - 6} className="m-coord">{-lon}°O</text></g>);
        })}
      </>)}
      {capas.etiquetas && (<>
        <text x="14" y="128" className="m-region">GUATEMALA</text>
        <text x="16" y="44" className="m-region menor">BELICE</text>
        <text x="26" y="300" className="m-region">EL SALVADOR</text>
        <text x="420" y="352" className="m-region">NICARAGUA</text>
        <text x="420" y="22" className="m-region agua">Mar Caribe</text>
        <text x="118" y="60" className="m-region agua menor">Golfo de Honduras</text>
        <text x="58" y="384" className="m-region agua">Océano Pacífico</text>
      </>)}
      <path d={CONTORNO_D} className="m-tierra" />
      {/* Relieve: zonas altas con curvas de nivel, recortadas al país */}
      <g clipPath={`url(#${id}pais)`} aria-hidden="true">
        {MONTANAS.map(([lo, la, rx, ry, g], i) => {
          const [x, y] = pt(lo, la);
          return (
            <g key={i} transform={`rotate(${g} ${x} ${y})`}>
              <ellipse cx={x} cy={y} rx={rx * 1.3} ry={ry * 1.3} fill={`url(#${id}alto)`} />
              {[1, 0.74, 0.5, 0.27].map((f, j) => <path key={f} d={nivel(x + j * 1.5, y - j, rx * f, ry * f, i * 1.7 + j * 0.6)} className="m-nivel" />)}
            </g>
          );
        })}
        {RIOS_D.map((d, i) => <path key={i} d={d} className="m-rio" />)}
      </g>
      {ISLAS.map(([lo, la, rx, ry], i) => {
        const [x, y] = pt(lo, la);
        return <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} className="m-tierra" transform={`rotate(-12 ${x} ${y})`} />;
      })}
      {capas.ciudades && Object.entries(CIUDADES).filter(([, c]) => !c.hub).map(([nombre, c]) => (
        <g key={nombre} className="m-ciudad">
          <circle cx={c.p[0]} cy={c.p[1]} r={2.2 * k} />
          {capas.etiquetas && <text x={c.p[0] + 6 * k} y={c.p[1] + 3.5 * k}>{nombre}</text>}
        </g>
      ))}
      {/* Escala: 1° de longitud son unos 107 km a esta latitud. */}
      <g transform={`translate(${ANCHO - 128} ${ALTO - 30})`} className="m-escala">
        <rect x="0" y="0" width="46.75" height="4" className="lleno" /><rect x="46.75" y="0" width="46.75" height="4" className="vacio" />
        <text x="0" y="-4">0</text><text x="46.75" y="-4" textAnchor="middle">50</text><text x="93.5" y="-4" textAnchor="end">100 km</text>
      </g>
      {/* Rosa de los vientos */}
      <g transform={`translate(${ANCHO - 26} 86)`} className="m-norte" aria-hidden="true">
        <circle r="15" /><circle r="11" className="interior" />
        <path d="M0 -12 L3 0 L0 12 L-3 0Z" className="eje" /><path d="M-12 0 L0 -2.4 L12 0 L0 2.4Z" className="eje claro" />
        <path d="M0 -12 L3 0 L-3 0Z" />
        <text y="-19" textAnchor="middle">N</text>
      </g>
      <Hubs hub={hub} etiquetas={capas.etiquetas} k={k} sinNombre={sinNombre} />
    </>
  );
}

function Hubs({ hub, etiquetas, k, sinNombre }: { hub?: string | null; etiquetas: boolean; k: number; sinNombre: string[] }) {
  return (
    <>
      {HUBS.map((nombre) => {
        const { p, sede } = CIUDADES[nombre];
        const abajo = nombre === "Choluteca" || nombre === "Tegucigalpa";
        return (
          <g key={nombre} className={cn("m-hub", sede && "sede", hub === nombre && "activo", hub && hub !== nombre && "opaco")}>
            {/* Señal de radar: la sede emite más fuerte */}
            <circle cx={p[0]} cy={p[1]} r={12 * k} className="m-radar" />
            {sede && <circle cx={p[0]} cy={p[1]} r={12 * k} className="m-radar tarde" />}
            <rect x={p[0] - 6.5 * k} y={p[1] - 6.5 * k} width={13 * k} height={13 * k} rx={3.5 * k} className="anillo" />
            <rect x={p[0] - 2.75 * k} y={p[1] - 2.75 * k} width={5.5 * k} height={5.5 * k} rx={1.2 * k} className="nucleo" />
            {etiquetas && !sinNombre.includes(nombre) && <text x={abajo ? p[0] : p[0] + 11 * k} y={abajo ? p[1] + 21 * k : p[1] + 4 * k} textAnchor={abajo ? "middle" : "start"}>{nombre}</text>}
          </g>
        );
      })}
    </>
  );
}

/** Mapa de toda la red: cada envío activo es un punto sobre su ruta que se puede señalar y abrir. */
export function MapaRed({
  envios, resaltado, onResaltar, onAbrir, className, viewBox = `0 0 ${ANCHO} ${ALTO}`, capas = CAPAS_INICIALES, hub,
}: {
  envios: EnvioMapa[]; resaltado?: string | null; onResaltar?: (g: string | null) => void; onAbrir?: (g: string) => void;
  className?: string; viewBox?: string; capas?: Capas; hub?: string | null;
}) {
  const activos = envios.filter((e) => !esFinal(e.estado as Estado));
  // Al acercar, los textos y marcadores mantienen su tamaño en pantalla.
  const [ref, factor] = useFactorPantalla();
  const k = (Number(viewBox.split(/\s+/)[2]) / ANCHO || 1) * factor;
  return (
    <svg ref={ref} viewBox={viewBox} className={cn("block h-auto w-full select-none", className)} style={{ "--k": k } as React.CSSProperties}
      role="group" aria-label={`Mapa de Honduras con ${activos.length} envíos en camino`}>
      <Base capas={capas} hub={hub} k={k} />
      {capas.rutas && activos.map((e, n) => {
        const t = tramo(e), d = curva(t.a, t.b);
        const atenuado = !!resaltado && resaltado !== e.guia;
        const intl = e.tipo === "internacional";
        return (
          <g key={e.guia} className={cn("t-" + e.tipo, "transition-opacity duration-300")} style={{ opacity: atenuado ? 0.15 : 1 }} aria-hidden="true">
            {/* La ruta se traza desde el origen; las internacionales (punteadas) solo se funden */}
            <motion.path d={d} className={cn("m-ruta base", intl && "salida")} style={{ strokeWidth: resaltado === e.guia ? 3 * k : undefined }}
              initial={intl ? { opacity: 0 } : { pathLength: 0, opacity: 0 }} animate={intl ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.1, delay: 0.15 + n * 0.07, ease: [0.77, 0, 0.175, 1] }} />
            {capas.flujo && <Cometa d={d} k={k} retraso={(n * 0.53) % 2.6} />}
            <motion.circle cx={t.b[0]} cy={t.b[1]} r={3.5 * k} className="m-destino"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.9 + n * 0.07 }} />
            {t.salida && capas.etiquetas && (
              <text x={t.salida.p[0]} y={t.salida.p[1] + (t.salida.p[1] < 50 ? 16 : -8) * k} className="m-salida"
                textAnchor={t.salida.p[0] > ANCHO / 2 ? "end" : t.salida.p[0] < 60 ? "start" : "middle"}>{t.salida.texto} →</text>
            )}
          </g>
        );
      })}
      {activos.map((e) => (
        <MarcaEnvio key={e.guia} e={e} k={k} foco={resaltado === e.guia} atenuado={!!resaltado && resaltado !== e.guia}
          onResaltar={onResaltar} onAbrir={onAbrir} />
      ))}
    </svg>
  );
}

/** Tres puntos que viajan por la ruta, como una estela: indica el sentido del flujo. */
function Cometa({ d, k, retraso }: { d: string; k: number; retraso: number }) {
  return (
    <g aria-hidden="true">
      {[0, 1, 2].map((n) => (
        <g key={n} className="m-cometa" style={{ offsetPath: `path('${d}')`, animationDelay: `${retraso - n * 0.07}s` }}>
          <circle r={(2.6 - n * 0.7) * k} opacity={1 - n * 0.3} />
        </g>
      ))}
    </g>
  );
}

// Fracción de ruta que se mostró la última vez para cada guía: el punto se desliza desde ahí.
const avanceMostrado = new Map<string, number>();

/** Envío sobre el mapa: cuando cambia de estado, se desliza por su ruta hasta la nueva posición. */
function MarcaEnvio({ e, k, foco, atenuado, onResaltar, onAbrir }: {
  e: EnvioMapa; k: number; foco: boolean; atenuado: boolean; onResaltar?: (g: string | null) => void; onAbrir?: (g: string) => void;
}) {
  const quieto = useReducedMotion();
  const t = tramo(e);
  const destino = Math.min(0.94, Math.max(0.08, AVANCE[e.estado as Estado] ?? 0));
  const f = useMotionValue(quieto ? destino : avanceMostrado.get(e.guia) ?? 0);
  const x = useTransform(f, (v) => puntoEn(t.a, t.b, v)[0]);
  const y = useTransform(f, (v) => puntoEn(t.a, t.b, v)[1]);
  useEffect(() => {
    avanceMostrado.set(e.guia, destino);
    if (quieto) { f.set(destino); return; }
    const c = animate(f, destino, { duration: 1.4, delay: 0.35, ease: [0.77, 0, 0.175, 1] });
    return () => c.stop();
  }, [destino, e.guia, quieto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.g className={cn("m-marca cursor-pointer outline-none", "t-" + e.tipo, foco && "foco")}
      style={{ opacity: atenuado ? 0.35 : 1 }}
      role="link" tabIndex={0} aria-label={`Envío ${e.guia}, ${e.tipo}, ${e.estado}. Abrir`}
      onPointerEnter={() => onResaltar?.(e.guia)} onPointerLeave={() => onResaltar?.(null)}
      onFocus={() => onResaltar?.(e.guia)} onBlur={() => onResaltar?.(null)}
      onClick={() => onAbrir?.(e.guia)}
      onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onAbrir?.(e.guia); } }}>
      <motion.circle cx={x} cy={y} r={14 * k} fill="transparent" />
      <motion.circle cx={x} cy={y} r={7 * k} className="pulso-mapa" />
      {foco && <motion.circle cx={x} cy={y} r={13 * k} className="m-foco" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} />}
      <motion.circle cx={x} cy={y} r={(foco ? 7.5 : 5.5) * k} className="punto" />
    </motion.g>
  );
}

/* ---------- Red logística: mapa con barra de herramientas, capas, zoom y sucursales ---------- */
const TIPOS: TipoEnvio[] = ["nacional", "express", "internacional"];
const NOMBRE_TIPO: Record<TipoEnvio, string> = { nacional: "Nacional", express: "Express", internacional: "Internacional" };
const PUNTO_TIPO: Record<TipoEnvio, string> = { nacional: "bg-nacional", express: "bg-express", internacional: "bg-internacional" };
const NIVELES = [1, 1.6, 2.5, 4];

export function RedLogistica({ envios, resaltado, onResaltar, onAbrir, enfocar, tipo: tipoFuera, onTipo }: {
  envios: Resumen[]; resaltado: string | null; onResaltar: (g: string | null) => void; onAbrir: (g: string) => void;
  /** Guía a centrar en el mapa (por ejemplo, desde el menú de una tarjeta). */
  enfocar?: { guia: string; vez: number } | null;
  /** Filtro por tipo controlado desde fuera (opcional). */
  tipo?: TipoEnvio | "todos"; onTipo?: (t: TipoEnvio | "todos") => void;
}) {
  const [tipoPropio, setTipoPropio] = useState<TipoEnvio | "todos">("todos");
  const tipo = tipoFuera ?? tipoPropio;
  const setTipo = onTipo ?? setTipoPropio;
  const [hub, setHub] = useState<string | null>(null);
  const [capas, setCapas] = useState<Capas>(CAPAS_INICIALES);
  const [nivel, setNivel] = useState(0);
  const [centro, setCentro] = useState<P>([ANCHO / 2, ALTO / 2]);
  const arrastre = useRef<{ x: number; y: number; c: P; movio: boolean } | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const quieto = useReducedMotion();

  const activos = envios.filter((e) => !esFinal(e.estado));
  const visibles = activos.filter((e) => (tipo === "todos" || e.tipo === tipo) && (!hub || [tramo(e).origen, tramo(e).destino].includes(hub)));
  const zoom = NIVELES[nivel];
  const w = ANCHO / zoom, h = ALTO / zoom;
  const limitar = ([x, y]: P): P => [Math.min(ANCHO - w / 2, Math.max(w / 2, x)), Math.min(ALTO - h / 2, Math.max(h / 2, y))];
  const [cx, cy] = limitar(centro);
  const vb = { x: cx - w / 2, y: cy - h / 2, w, h };

  // La vista se desliza hacia el nuevo encuadre (zoom, centrar, sucursal); al arrastrar sigue al dedo sin demora.
  const [vista, setVista] = useState(vb);
  const actual = useRef(vb);
  useEffect(() => {
    const desde = actual.current;
    if (quieto || arrastre.current?.movio) { actual.current = vb; setVista(vb); return; }
    const c = animate(0, 1, {
      duration: 0.55, ease: [0.77, 0, 0.175, 1],
      onUpdate: (u) => {
        const v = { x: desde.x + (vb.x - desde.x) * u, y: desde.y + (vb.y - desde.y) * u, w: desde.w + (vb.w - desde.w) * u, h: desde.h + (vb.h - desde.h) * u };
        actual.current = v; setVista(v);
      },
    });
    return () => c.stop();
  }, [vb.x, vb.y, vb.w, quieto]); // eslint-disable-line react-hooks/exhaustive-deps

  const acercar = (n: number, p?: P) => { setNivel(Math.max(0, Math.min(NIVELES.length - 1, n))); if (p) setCentro(p); };
  const reiniciar = () => { setNivel(0); setCentro([ANCHO / 2, ALTO / 2]); };

  // Centrar un envío pedido desde fuera.
  useEffect(() => {
    if (!enfocar) return;
    const e = envios.find((x) => x.guia === enfocar.guia);
    if (!e) return;
    setTipo("todos"); setHub(null);
    acercar(2, posicion(e));
    onResaltar(e.guia);
    // Espera a que el menú cierre y devuelva el foco a su botón; si no, ese foco anula el desplazamiento.
    const t = setTimeout(() => caja.current?.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "center" }), 80);
    return () => clearTimeout(t);
  }, [enfocar?.vez]); // eslint-disable-line react-hooks/exhaustive-deps

  const abajo = (ev: PE<HTMLDivElement>) => {
    if (zoom === 1 || ev.button !== 0) return;
    arrastre.current = { x: ev.clientX, y: ev.clientY, c: [cx, cy], movio: false };
  };
  const mover = (ev: PE<HTMLDivElement>) => {
    const a = arrastre.current, el = caja.current;
    if (!a || !el) return;
    const k = vb.w / el.clientWidth;
    const dx = ev.clientX - a.x, dy = ev.clientY - a.y;
    if (!a.movio && Math.hypot(dx, dy) < 4) return;
    if (!a.movio) { a.movio = true; el.setPointerCapture(ev.pointerId); }
    setCentro([a.c[0] - dx * k, a.c[1] - dy * k]);
  };
  const soltar = () => { arrastre.current = null; };

  const conteo = (t: TipoEnvio | "todos") => activos.filter((e) => t === "todos" || e.tipo === t).length;
  const porHub = useMemo(() => Object.fromEntries(HUBS.map((n) => {
    const salen = activos.filter((e) => tramo(e).origen === n).length;
    const llegan = activos.filter((e) => tramo(e).destino === n).length;
    return [n, { salen, llegan }];
  })), [activos]);
  const maxHub = Math.max(1, ...Object.values(porHub).map((v) => v.salen + v.llegan));

  const foco = visibles.find((e) => e.guia === resaltado);
  const etiqueta = foco && (() => {
    const [x, y] = posicion(foco);
    const izq = ((x - vista.x) / vista.w) * 100, arr = ((y - vista.y) / vista.h) * 100;
    if (izq < 0 || izq > 100 || arr < 0 || arr > 100) return null;
    const t = tramo(foco);
    return { izq, arr, t };
  })();

  return (
    <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        {/* Barra de herramientas */}
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3 sm:px-5">
          <div className="flex max-w-full overflow-x-auto rounded-lg bg-muted p-1 [scrollbar-width:none]" role="group" aria-label="Filtrar el mapa por tipo de envío">
            {(["todos", ...TIPOS] as const).map((t) => (
              <button key={t} onClick={() => setTipo(t)} aria-pressed={tipo === t}
                className={cn("relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold transition-colors",
                  tipo === t ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                {tipo === t && <motion.span layoutId="mapa-tipo" className="absolute inset-0 rounded-md bg-card shadow-sm" transition={{ type: "spring", stiffness: 450, damping: 36 }} />}
                {t !== "todos" && <span className={cn("relative size-2 rounded-full", PUNTO_TIPO[t])} aria-hidden="true" />}
                <span className="relative">{t === "todos" ? "Todos" : NOMBRE_TIPO[t]}</span>
                <span className="num relative text-xs text-muted-foreground">{conteo(t)}</span>
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Menu>
              <MenuTrigger asChild>
                <button className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm font-semibold hover:bg-muted data-[state=open]:bg-muted">
                  <Layers className="size-4" aria-hidden="true" />Capas
                </button>
              </MenuTrigger>
              <MenuContent className="w-60">
                <MenuEtiqueta>Mostrar en el mapa</MenuEtiqueta>
                {([
                  ["rutas", "Rutas"], ["flujo", "Animación del flujo"], ["ciudades", "Otras ciudades"],
                  ["etiquetas", "Nombres y regiones"], ["reticula", "Coordenadas"],
                ] as const).map(([k, texto]) => (
                  <MenuCheckbox key={k} checked={capas[k]} onSelect={(e) => e.preventDefault()}
                    onCheckedChange={(v) => setCapas((c) => ({ ...c, [k]: !!v }))}>{texto}</MenuCheckbox>
                ))}
                <MenuSeparador />
                <MenuItem onSelect={() => setCapas(CAPAS_INICIALES)}><RotateCcw />Restablecer capas</MenuItem>
              </MenuContent>
            </Menu>
            <div className="flex overflow-hidden rounded-lg border bg-card" role="group" aria-label="Zoom del mapa">
              <Tooltip contenido="Acercar"><button onClick={() => acercar(nivel + 1)} disabled={nivel === NIVELES.length - 1} aria-label="Acercar" className="grid size-9 cursor-pointer place-items-center hover:bg-muted disabled:cursor-default disabled:opacity-40"><Plus className="size-4" /></button></Tooltip>
              <Tooltip contenido="Alejar"><button onClick={() => acercar(nivel - 1)} disabled={nivel === 0} aria-label="Alejar" className="grid size-9 cursor-pointer place-items-center border-x hover:bg-muted disabled:cursor-default disabled:opacity-40"><Minus className="size-4" /></button></Tooltip>
              <Tooltip contenido="Ver todo el país"><button onClick={reiniciar} aria-label="Ver todo el país" className="grid size-9 cursor-pointer place-items-center hover:bg-muted"><Locate className="size-4" /></button></Tooltip>
            </div>
          </div>
        </div>

        {/* Mapa */}
        <div ref={caja} className={cn("relative overflow-hidden", zoom > 1 ? "cursor-grab touch-none active:cursor-grabbing" : "touch-pan-y")}
          onPointerDown={abajo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
          onDoubleClick={(ev) => {
            const r = ev.currentTarget.getBoundingClientRect();
            acercar(nivel + 1, [vb.x + ((ev.clientX - r.left) / r.width) * vb.w, vb.y + ((ev.clientY - r.top) / r.height) * vb.h]);
          }}>
          <MapaRed envios={visibles} resaltado={resaltado} onResaltar={onResaltar} capas={capas} hub={hub}
            onAbrir={(g) => { if (!arrastre.current?.movio) onAbrir(g); }}
            viewBox={`${vista.x.toFixed(2)} ${vista.y.toFixed(2)} ${vista.w.toFixed(2)} ${vista.h.toFixed(2)}`} />
          <AnimatePresence>
            {etiqueta && foco && (
              <motion.div key={foco.guia} role="tooltip"
                initial={{ opacity: 0, y: 4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute z-10 w-64 rounded-lg border bg-popover p-3 text-sm shadow-xl"
                style={{
                  left: `clamp(8.5rem, ${etiqueta.izq}%, calc(100% - 8.5rem))`, top: `${etiqueta.arr}%`,
                  translate: etiqueta.arr < 45 ? "-50% 18px" : "-50% calc(-100% - 18px)",
                }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="guia">{foco.guia}</span><Insignia estado={foco.estado} />
                </div>
                <div className="mt-2 flex items-center gap-2 font-semibold">
                  <span className="truncate">{etiqueta.t.origen}</span><ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{etiqueta.t.destino}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5"><Vehiculo tipo={foco.tipo} className="h-3.5 w-5" /><span className="truncate">{NOMBRE_TIPO[foco.tipo]} · {foco.cliente_nombre}</span></span>
                  <span className="num shrink-0 font-semibold text-foreground">{lempiras(foco.total)}</span>
                </div>
                <div className="mt-2 border-t pt-2 text-xs text-muted-foreground">Clic para abrir el envío</div>
              </motion.div>
            )}
          </AnimatePresence>
          {visibles.length === 0 && (
            <div className="absolute inset-0 grid place-items-center">
              <p className="rounded-lg border bg-card/95 px-4 py-2 text-sm text-muted-foreground shadow-sm">No hay envíos en camino con este filtro.</p>
            </div>
          )}
          {zoom > 1 && <span className="absolute bottom-3 left-3 rounded-md bg-card/90 px-2 py-1 text-xs font-semibold text-muted-foreground shadow-sm">{zoom}× · arrastre para mover</span>}
        </div>

        {/* Leyenda */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">
          {TIPOS.map((t) => (
            <span key={t} className="flex items-center gap-2">
              <svg width="26" height="8" aria-hidden="true" className={"t-" + t}><path d="M1 4H25" className={cn("m-ruta base", t === "internacional" && "salida")} style={{ opacity: 1 }} /><circle cx="13" cy="4" r="3.5" className="m-leyenda" /></svg>
              {NOMBRE_TIPO[t]}
            </span>
          ))}
          <span className="flex items-center gap-2"><svg width="12" height="12" aria-hidden="true"><rect x="1" y="1" width="10" height="10" rx="3" className="m-leyenda-hub" /></svg>Sucursal</span>
          <span className="ml-auto hidden text-xs sm:inline">Doble clic para acercar · clic en un punto para abrir</span>
        </div>
      </div>

      {/* Sucursales */}
      <aside className="border-t lg:border-t-0 lg:border-l" aria-label="Sucursales">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Sucursales</h3>
          {hub && <button onClick={() => setHub(null)} className="cursor-pointer text-xs font-semibold text-primary hover:underline">Ver todas</button>}
        </div>
        <ul className="grid grid-cols-2 gap-1 px-2 pb-3 lg:grid-cols-1">
          {HUBS.map((n) => {
            const { salen, llegan } = porHub[n];
            const on = hub === n;
            return (
              <li key={n}>
                <button onClick={() => { const nuevo = on ? null : n; setHub(nuevo); if (nuevo) acercar(Math.max(nivel, 1), CIUDADES[n].p); }}
                  aria-pressed={on}
                  className={cn("w-full cursor-pointer rounded-lg px-2.5 py-2 text-left transition-colors", on ? "bg-primary/10 ring-1 ring-primary/40" : "hover:bg-muted")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{n}</span>
                    {CIUDADES[n].sede && <span className="shrink-0 rounded bg-accent/20 px-1.5 text-[0.6875rem] font-bold text-accent-foreground dark:text-accent">SEDE</span>}
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${((salen + llegan) / maxHub) * 100}%` }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
                  </div>
                  <div className="num mt-1 text-xs text-muted-foreground">{salen} salen · {llegan} llegan</div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}

/* ---------- Mapa de un solo envío ---------- */
const mostrado = new Map<string, number>(); // guía → fracción mostrada la última vez

/** Mapa de un solo envío: el marcador avanza hasta donde va según su estado. */
export function MapaRuta({ envio, className }: { envio: EnvioMapa; className?: string }) {
  const quieto = useReducedMotion();
  const t = tramo(envio);
  const d = curva(t.a, t.b);
  const meta = AVANCE[envio.estado as Estado] ?? 0;
  const [f, setF] = useState(() => (mostrado.has(envio.guia) ? mostrado.get(envio.guia)! : quieto ? meta : 0));

  useEffect(() => {
    const desde = f;
    mostrado.set(envio.guia, meta);
    if (quieto || desde === meta) { setF(meta); return; }
    let raf = 0;
    const inicio = performance.now(), dur = 1400;
    const paso = (ahora: number) => {
      const x = Math.min(1, (ahora - inicio) / dur);
      setF(desde + (meta - desde) * (1 - Math.pow(1 - x, 3)));
      if (x < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [envio.guia, meta]); // eslint-disable-line react-hooks/exhaustive-deps

  const [x, y] = puntoEn(t.a, t.b, f);
  const [ref, k] = useFactorPantalla();
  const etiqueta = (p: P, texto: string, clase: string, sub: string) => {
    const der = p[0] > ANCHO - 170, arriba = p[1] > 40;
    const tx = der ? p[0] - 12 : p[0] + 12, ty = arriba ? p[1] - 14 : p[1] + 26;
    return (
      <g className={cn("m-etiqueta", clase)}>
        <circle cx={p[0]} cy={p[1]} r="6" />
        <text x={tx} y={ty - 13} textAnchor={der ? "end" : "start"} className="sub">{sub}</text>
        <text x={tx} y={ty} textAnchor={der ? "end" : "start"}>{texto}</text>
      </g>
    );
  };

  return (
    <svg ref={ref} style={{ "--k": k } as React.CSSProperties} viewBox={envio.tipo === "internacional" ? `0 0 ${ANCHO} ${ALTO}` : `0 50 ${ANCHO} 345`} className={cn("block h-auto w-full", className)}
      role="img" aria-label={`Ruta del envío ${envio.guia} de ${t.origen} a ${t.destino}`}>
      <Base capas={{ ...CAPAS_INICIALES, ciudades: false, etiquetas: true }} sinNombre={[t.origen, t.destino]} k={k} />
      <g className={"t-" + envio.tipo}>
        <path d={d} className="m-ruta fondo" />
        <path d={d} className="m-ruta avance" pathLength={100} style={{ strokeDasharray: `${f * 100} 100` }} />
        {etiqueta(t.a, t.origen, "origen", "ORIGEN")}
        {etiqueta(t.b, t.destino, "destino", "DESTINO")}
        <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})`} className="m-marca-ruta">
          {meta > 0 && meta < 1 && <circle r="13" className="pulso-mapa" />}
          <circle r="13" className="fondo" />
          <Vehiculo tipo={envio.tipo} enSvg={{ x: -10, y: -6.25, ancho: 20 }} />
        </g>
      </g>
    </svg>
  );
}
