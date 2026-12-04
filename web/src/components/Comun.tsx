import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Code2 } from "lucide-react";
import type { Estado } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { ESTRELLA } from "./Ilustraciones";

/* ---------- Insignia de estado ---------- */
const COLOR_ESTADO: Record<Estado, string> = {
  "Registrado": "bg-secondary text-secondary-foreground",
  "En tránsito": "bg-info-suave text-info",
  "Retenido en aduana": "bg-alerta-suave text-alerta",
  "En reparto": "bg-violeta-suave text-violeta",
  "Entregado": "bg-ok-suave text-ok",
  "Cancelado": "bg-destructive/12 text-destructive",
};

export function Insignia({ estado, className }: { estado: Estado; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold", COLOR_ESTADO[estado], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {estado}
    </span>
  );
}

/* ---------- Contador animado ---------- */
export function Contador({ valor, formato = (n) => Math.round(n).toLocaleString("es-HN"), className }: { valor: number; formato?: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previo = useRef(0);
  const quieto = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (quieto) { el.textContent = formato(valor); previo.current = valor; return; }
    const ctl = animate(previo.current, valor, {
      duration: 0.8, ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => { el.textContent = formato(v); },
    });
    previo.current = valor;
    return () => ctl.stop();
  }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className={cn("num", className)}>{formato(0)}</span>;
}

/* ---------- Modo «Mostrar patrones» ---------- */
const ContextoPatrones = createContext(false);
export const ProveedorPatrones = ContextoPatrones.Provider;
export const usePatrones = () => useContext(ContextoPatrones);

/** Etiqueta con el patrón de diseño que hace funcionar esa parte de la pantalla. */
export function Patron({ nombre }: { nombre: string }) {
  const visible = usePatrones();
  return (
    <AnimatePresence>
      {visible && (
        <motion.span
          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-accent/50 bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent-foreground dark:text-accent"
          title="Patrón de diseño"
        >
          <Code2 className="size-3.5" aria-hidden="true" />{nombre}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Explicación técnica que solo aparece en modo patrones. */
export function Explica({ children }: { children: ReactNode }) {
  const visible = usePatrones();
  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <div className="mt-4 rounded-lg border border-dashed border-accent/60 bg-accent/8 p-3 text-sm text-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:text-[0.8125rem]">
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Festejo: cinco estrellas de la bandera ---------- */
let disparar: (() => void) | null = null;
export const festejar = () => disparar?.();

export function Festejo() {
  const [rafagas, setRafagas] = useState<number[]>([]);
  const quieto = useReducedMotion();
  useEffect(() => {
    disparar = () => { if (!quieto) setRafagas((r) => [...r, Date.now()]); };
    return () => { disparar = null; };
  }, [quieto]);
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] grid grid-cols-1 place-items-center" aria-hidden="true">
      {rafagas.map((id) => (
        <div key={id} className="absolute">
          {[0, 1, 2, 3, 4].map((i) => {
            const ang = ((-90 + i * 72) * Math.PI) / 180;
            return (
              <motion.svg key={i} viewBox="0 0 20 20" className="absolute -top-5 -left-5 size-10 text-turquesa drop-shadow-lg"
                initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
                animate={{ x: Math.cos(ang) * 140, y: Math.sin(ang) * 140, scale: [0, 1.4, 1], rotate: 180, opacity: [1, 1, 0] }}
                transition={{ duration: 1.3, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
                onAnimationComplete={() => i === 4 && setRafagas((r) => r.filter((x) => x !== id))}>
                <polygon points={ESTRELLA} fill="currentColor" />
              </motion.svg>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ---------- Encabezado de vista ---------- */
export function Encabezado({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{titulo}</h1>
        {descripcion && <p className="mt-1.5 text-muted-foreground">{descripcion}</p>}
      </div>
      {children}
    </div>
  );
}

/* ---------- Entrada escalonada ---------- */
export const escalonado = {
  oculto: {},
  visible: { transition: { staggerChildren: 0.06 } },
};
export const subir = {
  oculto: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } },
};
