/* Ilustraciones propias de Zyntra (SVG). No dependen de internet ni de licencias. */
import { useId, useRef, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { TipoEnvio } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Foto } from "./Foto";

const RUEDA = "var(--noche)";

/** Vehículo de cada tipo. Con `enSvg` se dibuja dentro de otro SVG, en esas coordenadas. */
export function Vehiculo({ tipo, className, enSvg }: { tipo: TipoEnvio; className?: string; enSvg?: { x: number; y: number; ancho: number } }) {
  const color = { nacional: "text-nacional", express: "text-express", internacional: "text-internacional" }[tipo];
  const medidas = enSvg ? { x: enSvg.x, y: enSvg.y, width: enSvg.ancho, height: enSvg.ancho * 0.625 } : {};
  return (
    <svg viewBox="0 0 32 20" aria-hidden="true" {...medidas} className={cn(!enSvg && "h-5 w-8 shrink-0", color, className)}>
      {tipo === "nacional" && (<>
        <rect x="1" y="3" width="18" height="11" rx="2" fill="currentColor" />
        <path d="M20 6h6l4 4.5V14H20z" fill="currentColor" />
        <path d="M22 7.5h3.4l2.4 2.8H22z" fill="#fff" opacity=".85" />
        <circle cx="7" cy="15.5" r="2.8" fill={RUEDA} stroke="#fff" strokeWidth="1.2" />
        <circle cx="24.5" cy="15.5" r="2.8" fill={RUEDA} stroke="#fff" strokeWidth="1.2" />
      </>)}
      {tipo === "internacional" && (<>
        <path d="M2 10.6c0-.9.6-1.5 1.6-1.5H13L8.6 1.4h3.1l7.5 7.7h7.1c2.3 0 4.2.6 4.2 1.5s-1.9 1.5-4.2 1.5h-7.1l-7.5 7.7H8.6L13 12.1H3.6c-1 0-1.6-.6-1.6-1.5z" fill="currentColor" />
        <path d="M2.4 7.2h2.7l2 2.1H3.6z" fill="currentColor" />
      </>)}
      {tipo === "express" && (<>
        <path d="M1 7h7M3 10.5h6M1 14h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11 13.5h8.5l3-6.5h3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="11.5" y="5" width="7" height="6" rx="1.2" fill="currentColor" />
        <circle cx="13" cy="15" r="3.2" fill={RUEDA} stroke="#fff" strokeWidth="1.2" />
        <circle cx="27" cy="15" r="3.2" fill={RUEDA} stroke="#fff" strokeWidth="1.2" />
      </>)}
    </svg>
  );
}

export const ESTRELLA = "10,1 12.4,7.3 19.1,7.6 13.9,11.8 15.6,18.3 10,14.6 4.4,18.3 6.1,11.8 0.9,7.6 7.6,7.3";

/** Coordenadas del logo (viewBox 0 0 64 64): una cinta que se dobla en Z. */
export const LOGO = {
  // Cinta de empaque doblada en Z (rejilla de 64). Las puntas se redondean con un trazo del mismo color.
  arriba: "M14 13 H50 L43 23 H14 Z",
  pliegue: "M41 13 H51 L23 51 H13 Z",
  sombra: "M43 23 L39.4 28 L37 23 Z",
  abajo: "M20.2 41 H47 L54.5 46 L47 51 H13 Z",
  brillo: "M16 15.6 H44.5",
  estela: ["M3.5 43.6 H9", "M6 48.4 H10"],
};

/**
 * Logo de Zyntra: una cinta de empaque que se dobla en Z. Arriba el turquesa de
 * la bandera, el pliegue azul profundo que pasa por detrás y abajo el naranja de
 * entrega, que termina en flecha y deja una estela de velocidad. Al cargar, la
 * cinta se «pega» por partes.
 */
export function Logo({ className, fondo = false }: { className?: string; fondo?: boolean }) {
  const quieto = useReducedMotion();
  const entra = (retraso: number, desde: { x?: number; y?: number }) => quieto ? {} : {
    initial: { opacity: 0, ...desde },
    animate: { opacity: 1, x: 0, y: 0 },
    transition: { delay: retraso, type: "spring" as const, stiffness: 320, damping: 22 },
  };
  const id = useId().replace(/:/g, "");
  const redondo = { strokeWidth: 2.4, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10 overflow-visible", className)} aria-hidden="true">
      <defs>
        <linearGradient id={id + "a"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3fd3f0" /><stop offset="1" stopColor="#0e9cc4" /></linearGradient>
        <linearGradient id={id + "p"} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b7fa3" /><stop offset="1" stopColor="#173d8f" /></linearGradient>
        <linearGradient id={id + "b"} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff7a2f" /><stop offset="1" stopColor="#ffb238" /></linearGradient>
        <linearGradient id={id + "f"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#15395a" /><stop offset="1" stopColor="#0a1a2b" /></linearGradient>
        <radialGradient id={id + "g"} cx="0.2" cy="0.1" r="0.9"><stop offset="0" stopColor="#3fd3f0" stopOpacity=".35" /><stop offset="1" stopColor="#3fd3f0" stopOpacity="0" /></radialGradient>
      </defs>
      {fondo && (<>
        <rect width="64" height="64" rx="16" fill={`url(#${id}f)`} />
        <rect width="64" height="64" rx="16" fill={`url(#${id}g)`} />
      </>)}
      <motion.g {...entra(0.12, { y: -6 })}><path d={LOGO.pliegue} fill={`url(#${id}p)`} stroke={`url(#${id}p)`} {...redondo} /></motion.g>
      <path d={LOGO.sombra} fill="#04223a" opacity={0.6} />
      <motion.g {...entra(0, { x: -10 })}>
        <path d={LOGO.arriba} fill={`url(#${id}a)`} stroke={`url(#${id}a)`} {...redondo} />
        <path d={LOGO.brillo} stroke="#fff" strokeOpacity={0.45} strokeWidth={1.3} strokeLinecap="round" />
      </motion.g>
      <motion.g {...entra(0.24, { x: 10 })}>
        <path d={LOGO.abajo} fill={`url(#${id}b)`} stroke={`url(#${id}b)`} {...redondo} />
        {LOGO.estela.map((d, i) => <path key={d} d={d} stroke="#ff8a2a" strokeOpacity={0.9 - i * 0.35} strokeWidth={2.6} strokeLinecap="round" />)}
      </motion.g>
    </svg>
  );
}

/** Logo y nombre juntos. `claro` para fondos oscuros. */
export function Marca({ className, tamano = "md", lema }: { className?: string; tamano?: "sm" | "md" | "lg"; lema?: string }) {
  const icono = { sm: "size-7", md: "size-9", lg: "size-11" }[tamano];
  const texto = { sm: "text-lg", md: "text-2xl", lg: "text-[1.75rem]" }[tamano];
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Logo className={icono} />
      <span className="leading-none">
        <strong className={cn("block font-extrabold tracking-tight [font-stretch:125%]", texto)}>
          zyntra<span className="text-accent">.</span>
        </strong>
        {lema && <small className="mt-1 block text-xs font-medium opacity-65">{lema}</small>}
      </span>
    </span>
  );
}




/** Foto del tipo de envío para las tarjetas de selección. Se acerca un poco cuando está elegida. */
export function IlustracionTipo({ tipo, activo, className }: { tipo: TipoEnvio; activo: boolean; className?: string }) {
  return (
    <div className={cn("relative h-24 overflow-hidden rounded-lg bg-muted", className)}>
      <Foto nombre={tipo} sizes="320px" decorativa
        className={cn("transition-transform duration-500 ease-out", activo ? "scale-105" : "scale-100 saturate-[0.85]")} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" aria-hidden="true" />
    </div>
  );
}

interface Caja { largo_cm: string; ancho_cm: string; alto_cm: string; peso_kg: string; fragil: boolean }

/**
 * Caja en perspectiva con sus proporciones reales. Se puede girar arrastrando
 * (o con las flechas del teclado) para verla desde otro lado.
 */
export function CajaIso({ p }: { p: Caja }) {
  const [giro, setGiro] = useState(30);
  const arrastre = useRef<{ x: number; g: number } | null>(null);
  const n = (v: string, d: number) => (Number(v) > 0 ? Number(v) : d);
  const completo = ["peso_kg", "alto_cm", "ancho_cm", "largo_cm"].every((c) => Number(p[c as keyof Caja]) > 0);
  const a = n(p.largo_cm, 40), b = n(p.ancho_cm, 30), c = n(p.alto_cm, 20);
  const s = 60 / Math.max(a, b, c);
  const rad = (giro * Math.PI) / 180;
  const X: [number, number] = [Math.cos(rad), -Math.sin(rad) * 0.58];
  const Y: [number, number] = [-Math.sin(rad), -Math.cos(rad) * 0.58];
  const O: [number, number] = [70, 108];
  const mas = (P: number[], V: number[], k: number) => [P[0] + V[0] * k, P[1] + V[1] * k];
  const sube = (P: number[]) => [P[0], P[1] - c * s];
  const Gx = mas(O, X, a * s), Gy = mas(O, Y, b * s), Gxy = mas(Gx, Y, b * s);
  const pts = (...ps: number[][]) => ps.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ");
  const cinta1 = sube(mas(O, Y, (b * s) / 2)), cinta2 = mas(cinta1, X, a * s);

  const mover = (e: PointerEvent) => {
    if (!arrastre.current) return;
    setGiro(Math.max(5, Math.min(85, arrastre.current.g + (e.clientX - arrastre.current.x) * 0.6)));
  };

  return (
    <svg
      viewBox="0 0 140 130" role="slider" tabIndex={0} aria-label="Girar la caja" aria-valuemin={5} aria-valuemax={85} aria-valuenow={Math.round(giro)}
      className={cn("h-44 w-full cursor-grab touch-none select-none active:cursor-grabbing", !completo && "opacity-45")}
      onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); arrastre.current = { x: e.clientX, g: giro }; }}
      onPointerMove={mover}
      onPointerUp={() => { arrastre.current = null; }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setGiro((g) => Math.max(5, g - 8));
        if (e.key === "ArrowRight") setGiro((g) => Math.min(85, g + 8));
      }}
    >
      <ellipse cx="70" cy={O[1] + 4} rx={(a + b) * s * 0.45 + 6} ry="6" fill="var(--foreground)" opacity=".08" />
      <polygon points={pts(O, Gy, sube(Gy), sube(O))} fill="oklch(0.72 0.09 65)" stroke="oklch(0.5 0.08 60)" strokeWidth="1" strokeLinejoin="round" />
      <polygon points={pts(O, Gx, sube(Gx), sube(O))} fill="oklch(0.8 0.09 70)" stroke="oklch(0.5 0.08 60)" strokeWidth="1" strokeLinejoin="round" />
      <polygon points={pts(sube(O), sube(Gx), sube(Gxy), sube(Gy))} fill="oklch(0.88 0.07 75)" stroke="oklch(0.5 0.08 60)" strokeWidth="1" strokeLinejoin="round" />
      <line x1={cinta1[0]} y1={cinta1[1]} x2={cinta2[0]} y2={cinta2[1]} stroke="var(--turquesa)" strokeWidth="3" />
      {p.fragil && (
        <g transform={`translate(${((O[0] + Gx[0]) / 2).toFixed(1)} ${((O[1] + Gx[1]) / 2 - (c * s) / 2).toFixed(1)})`}>
          <rect x="-18" y="-6" width="36" height="12" rx="2" fill="var(--destructive)" />
          <text y="3.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff">FRÁGIL</text>
        </g>
      )}
      <text x="70" y="126" textAnchor="middle" fontSize="11" fontWeight="650" fill="var(--muted-foreground)">
        {completo ? `${p.peso_kg} kg · arrastre para girar` : "Escriba las medidas"}
      </text>
    </svg>
  );
}

/** Ilustración para estados vacíos: caja abierta con una estrella. */
export function Vacio({ texto, className }: { texto: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-4 py-8 text-center text-muted-foreground", className)}>
      <svg viewBox="0 0 120 90" className="h-20 w-28" aria-hidden="true">
        <path d="M60 18 98 34v36L60 86 22 70V34z" fill="color-mix(in oklch, var(--primary) 12%, transparent)" />
        <path d="M60 18 98 34 60 50 22 34z" fill="var(--card)" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M22 34v36l38 16V50zM98 34v36L60 86V50z" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M41 26l38 16v10" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinejoin="round" />
        <polygon points={ESTRELLA} fill="var(--turquesa)" transform="translate(86 2) scale(.8)" />
      </svg>
      <p className="max-w-sm">{texto}</p>
    </div>
  );
}
