/* Estación de escaneo: ningún paquete entra a la bodega sin pasar por aquí.
   Mide peso y medidas (con eso se cobra) y toma rayos X para detectar artículos peligrosos. */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Check, RotateCcw, ScanLine, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { Inspeccion, Tamano } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Contador } from "./Comun";
import { Button } from "./ui/button";
import { Campo, Input } from "./ui/input";
import { Switch } from "./ui/switch";

export interface PaqueteEscaneo {
  contenido: string;
  tamano: Tamano | "";
  valor_declarado: string;
  fragil: boolean;
  simular: boolean;
  inspeccion: Inspeccion | null;
}
export const paqueteEscaneoVacio = (): PaqueteEscaneo => ({ contenido: "", tamano: "", valor_declarado: "", fragil: false, simular: false, inspeccion: null });
export const listo = (p: PaqueteEscaneo) => !!p.inspeccion?.aprobada;

const TAMANOS: { id: Tamano; nombre: string; ejemplo: string; caja: [number, number] }[] = [
  { id: "sobre", nombre: "Sobre", ejemplo: "Documentos", caja: [70, 8] },
  { id: "pequeno", nombre: "Pequeño", ejemplo: "Caja de zapatos", caja: [62, 38] },
  { id: "mediano", nombre: "Mediano", ejemplo: "Caja de microondas", caja: [84, 58] },
  { id: "grande", nombre: "Grande", ejemplo: "Caja de mudanza", caja: [104, 78] },
];
type Fase = "espera" | "midiendo" | "rayos" | "listo";

/** Lo que el cliente o el empleado completa antes de escanear, y la máquina en acción. */
export function EstacionEscaner({ p, n, onCambio, grande = false, demo = true }: {
  p: PaqueteEscaneo; n: number; onCambio: (parcial: Partial<PaqueteEscaneo>) => void;
  /** Versión para la pantalla táctil del autoservicio. */
  grande?: boolean;
  /** Muestra el interruptor para simular un objeto prohibido. */
  demo?: boolean;
}) {
  const quieto = useReducedMotion();
  const [fase, setFase] = useState<Fase>(p.inspeccion ? "listo" : "espera");
  const [error, setError] = useState<string | null>(null);
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);

  // Cambiar lo declarado o el tamaño invalida el escaneo: hay que pasar de nuevo.
  const declarar = (parcial: Partial<PaqueteEscaneo>) => {
    setError(null);
    if (p.inspeccion && ("contenido" in parcial || "tamano" in parcial || "simular" in parcial)) { onCambio({ ...parcial, inspeccion: null }); setFase("espera"); }
    else onCambio(parcial);
  };

  async function escanear() {
    if (!p.contenido.trim()) { setError("Escriba qué contiene el paquete."); return; }
    if (!p.tamano) { setError("Elija el tamaño aproximado para colocarlo en la banda."); return; }
    setError(null); onCambio({ inspeccion: null });
    const pausa = (ms: number) => new Promise((r) => setTimeout(r, quieto ? ms / 4 : ms));
    setFase("midiendo");
    const pedido = api<Inspeccion>("/api/escaner", { method: "POST", body: { contenido: p.contenido, tamano: p.tamano, simular_hallazgo: p.simular } });
    try {
      await pausa(1500);
      if (!vivo.current) return;
      setFase("rayos");
      const [r] = await Promise.all([pedido, pausa(1500)]);
      if (!vivo.current) return;
      onCambio({ inspeccion: r }); setFase("listo");
    } catch (e) {
      if (!vivo.current) return;
      setError((e as Error).message); setFase("espera");
    }
  }

  const ins = p.inspeccion;
  const ocupado = fase === "midiendo" || fase === "rayos";
  const caja = TAMANOS.find((t) => t.id === p.tamano)?.caja ?? [62, 38];

  return (
    <div className={cn("grid gap-5", grande ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" : "md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]")}>
      {/* Declaración */}
      <fieldset disabled={ocupado} className="grid content-start gap-4">
        <legend className="sr-only">Paquete {n}</legend>
        <Campo etiqueta="¿Qué contiene?" ayuda="Escriba lo que va adentro. Se compara con la imagen de rayos X.">
          <Input value={p.contenido} placeholder="Ropa y dos libros" className={cn(grande && "h-14 text-lg")}
            onChange={(e) => declarar({ contenido: e.target.value })} />
        </Campo>
        <div>
          <span className="mb-2 block text-sm font-semibold">Tamaño aproximado</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Tamaño aproximado">
            {TAMANOS.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={p.tamano === t.id} onClick={() => declarar({ tamano: t.id })}
                className={cn("flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 px-2 text-center transition-[border-color,background-color,transform] duration-150 ease-out active:scale-[0.97]",
                  grande ? "py-4" : "py-3",
                  p.tamano === t.id ? "border-primary bg-primary/6" : "border-border hover:border-input")}>
                <svg viewBox="0 0 40 30" className="h-7 w-9" aria-hidden="true">
                  <rect x={20 - t.caja[0] / 6} y={28 - t.caja[1] / 3.2} width={t.caja[0] / 3} height={Math.max(2.5, t.caja[1] / 3.2)} rx="1.5"
                    className={p.tamano === t.id ? "fill-primary/25 stroke-primary" : "fill-muted stroke-muted-foreground"} strokeWidth="1.5" />
                </svg>
                <span className="text-sm font-semibold">{t.nombre}</span>
                <span className="text-xs text-muted-foreground">{t.ejemplo}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 items-end gap-3">
          <Campo etiqueta="Valor declarado (L)" ayuda="Para el seguro.">
            <Input type="number" inputMode="decimal" min="0" value={p.valor_declarado} placeholder="0" className={cn(grande && "h-14 text-lg")}
              onChange={(e) => declarar({ valor_declarado: e.target.value })} />
          </Campo>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pb-6 text-sm font-semibold">
            <Switch checked={p.fragil} onCheckedChange={(v) => declarar({ fragil: v })} aria-label={`Paquete ${n} frágil`} />Es frágil
          </label>
        </div>
        {demo && (
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
            <span><b className="font-semibold text-foreground">Demostración:</b> los rayos X encuentran algo prohibido</span>
            <Switch checked={p.simular} onCheckedChange={(v) => declarar({ simular: v })} aria-label="Simular un objeto prohibido en los rayos X" />
          </label>
        )}
      </fieldset>

      {/* Máquina */}
      <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
        <div className="relative bg-noche">
          <Maquina fase={fase} caja={caja} rechazado={fase === "listo" && !!ins && !ins.aprobada} />
          <div className="absolute top-3 left-3 flex items-center gap-2 rounded-md bg-black/35 px-2 py-1 text-xs font-semibold tracking-wide text-white/85 uppercase backdrop-blur">
            <span className={cn("size-1.5 rounded-full", ocupado ? "pulso bg-turquesa text-turquesa" : fase === "listo" ? (ins?.aprobada ? "bg-ok" : "bg-destructive") : "bg-white/40")} aria-hidden="true" />
            {fase === "espera" ? "Escáner listo" : fase === "midiendo" ? "Pesando y midiendo…" : fase === "rayos" ? "Rayos X…" : ins?.aprobada ? "Inspección aprobada" : "Inspección rechazada"}
          </div>
        </div>
        <div className="flex flex-1 flex-col p-4" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {fase === "listo" && ins ? (
              <motion.div key={ins.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
                <Lecturas ins={ins} />
                {ins.aprobada ? (
                  <p className="mt-3 flex items-start gap-2 rounded-lg bg-ok-suave px-3 py-2.5 text-sm font-semibold text-ok">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Puede ingresar a bodega. Escaneo {ins.id}.
                  </p>
                ) : (
                  <div className="mt-3 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                    <p className="flex items-center gap-2 font-bold"><ShieldAlert className="size-4" aria-hidden="true" />No puede ingresar a bodega</p>
                    <ul className="mt-1.5 grid gap-1">
                      {ins.hallazgos.map((h, i) => <li key={i}><b>{h.articulo}</b> ({h.origen}). {h.detalle}</li>)}
                    </ul>
                    <p className="mt-2 text-foreground/80">Retire el artículo, corrija la declaración y vuelva a escanear.</p>
                  </div>
                )}
                <Button type="button" variant="outline" size={grande ? "lg" : "sm"} className="mt-3" onClick={escanear}><RotateCcw aria-hidden="true" />Escanear de nuevo</Button>
              </motion.div>
            ) : (
              <motion.div key="espera" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="flex flex-1 flex-col justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {ocupado ? "No retire el paquete de la banda." : "Coloque el paquete en la banda y presione escanear. El precio final se calcula con este peso y estas medidas."}
                </p>
                {error && <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}</p>}
                <Button type="button" size={grande ? "lg" : "default"} onClick={escanear} disabled={ocupado} className={cn(grande && "h-14 text-lg")}>
                  <ScanLine aria-hidden="true" />{ocupado ? "Escaneando…" : "Escanear paquete"}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Lecturas({ ins }: { ins: Inspeccion }) {
  const datos = [
    { etq: "Peso", valor: Number(ins.peso_kg), fmt: (v: number) => `${v.toFixed(2)} kg` },
    { etq: "Volumétrico", valor: Number(ins.peso_volumetrico_kg), fmt: (v: number) => `${v.toFixed(2)} kg` },
    { etq: "Se cobra", valor: Number(ins.peso_facturable_kg), fmt: (v: number) => `${v.toFixed(2)} kg` },
  ];
  return (
    <div>
      <dl className="grid grid-cols-3 gap-2">
        {datos.map((d) => (
          <div key={d.etq} className="rounded-lg bg-muted/60 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">{d.etq}</dt>
            <dd><Contador valor={d.valor} formato={d.fmt} className="num font-bold" /></dd>
          </div>
        ))}
      </dl>
      <p className="num mt-2 text-sm text-muted-foreground">Medidas: {Number(ins.alto_cm)} × {Number(ins.ancho_cm)} × {Number(ins.largo_cm)} cm</p>
    </div>
  );
}

/** Banda, túnel con láser de medición y rayos X. */
function Maquina({ fase, caja: [w, h], rechazado }: { fase: Fase; caja: [number, number]; rechazado: boolean }) {
  const enTunel = fase !== "espera";
  const x = enTunel ? 240 - w / 2 : 40;
  const y = 168 - h;
  const rayos = fase === "rayos" || fase === "listo";
  return (
    <svg viewBox="0 0 480 210" className="block h-auto w-full" role="img" aria-label="Escáner de peso, medidas y rayos X">
      <defs>
        <linearGradient id="esc-tunel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="oklch(0.36 0.05 240)" /><stop offset="1" stopColor="oklch(0.26 0.045 245)" /></linearGradient>
        <pattern id="esc-banda" width="18" height="12" patternUnits="userSpaceOnUse"><rect width="18" height="12" fill="oklch(0.3 0.03 245)" /><rect width="2" height="12" fill="oklch(0.38 0.03 245)" /></pattern>
      </defs>
      {/* Banda */}
      <g className={cn(enTunel && fase !== "listo" && "esc-banda-mueve")}>
        <rect x="-20" y="168" width="540" height="12" fill="url(#esc-banda)" />
      </g>
      <rect x="0" y="180" width="480" height="6" fill="oklch(0.2 0.03 245)" />
      {[30, 110, 190, 270, 350, 430].map((cx) => <circle key={cx} cx={cx} cy="194" r="7" fill="oklch(0.22 0.03 245)" stroke="oklch(0.4 0.03 245)" />)}

      {/* Báscula: lectura del peso bajo el túnel */}
      <rect x="196" y="186" width="88" height="5" rx="2" fill={enTunel ? "var(--turquesa)" : "oklch(0.35 0.03 245)"} opacity={enTunel ? 0.9 : 1} />

      {/* Túnel (fondo) */}
      <path d="M150 168 V60 Q150 34 176 34 H304 Q330 34 330 60 V168" fill={rayos ? "oklch(0.2 0.06 255)" : "oklch(0.24 0.04 245)"} style={{ transition: "fill 300ms" }} />

      {/* Caja */}
      <motion.g initial={false} animate={{ x, y }} transition={{ duration: 0.9, ease: [0.77, 0, 0.175, 1] }}>
        <rect width={w} height={Math.max(h, 6)} rx="3" fill={rayos ? "oklch(0.55 0.1 230 / 0.18)" : "oklch(0.72 0.09 70)"}
          stroke={rayos ? "oklch(0.8 0.12 220)" : "oklch(0.55 0.08 60)"} strokeWidth="1.5" style={{ transition: "fill 300ms, stroke 300ms" }} />
        {!rayos && h > 12 && <rect x={w / 2 - 6} y="0" width="12" height={h} fill="oklch(0.62 0.08 65)" />}
        {/* Lo que se ve con rayos X */}
        {rayos && h > 12 && (
          <g>
            <rect x={w * 0.12} y={h * 0.45} width={w * 0.34} height={h * 0.42} rx="3" fill="oklch(0.85 0.1 210 / 0.35)" />
            <circle cx={w * 0.7} cy={h * 0.6} r={Math.min(w, h) * 0.17} fill="oklch(0.85 0.1 210 / 0.3)" />
            <rect x={w * 0.55} y={h * 0.14} width={w * 0.3} height={h * 0.18} rx="2" fill={rechazado ? "oklch(0.65 0.22 25 / 0.85)" : "oklch(0.85 0.1 210 / 0.3)"}
              className={cn(rechazado && "esc-alerta")} />
          </g>
        )}
      </motion.g>

      {/* Láser de medición */}
      {fase === "midiendo" && <rect x="160" y="40" width="2" height="128" fill="var(--turquesa)" className="esc-laser" />}
      {/* Haz de rayos X */}
      {fase === "rayos" && <rect x="160" y="40" width="3" height="128" fill="oklch(0.85 0.14 200)" className="esc-laser rayos" />}

      {/* Cotas que aparecen al terminar de medir */}
      <AnimatePresence>
        {(fase === "rayos" || fase === "listo") && h > 6 && (
          <motion.g key="cotas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} stroke="var(--turquesa)" fill="var(--turquesa)">
            <path d={`M${240 - w / 2} ${y - 8} H${240 + w / 2}`} strokeWidth="1" />
            <path d={`M${240 - w / 2} ${y - 12} v8 M${240 + w / 2} ${y - 12} v8`} strokeWidth="1" />
            <path d={`M${240 + w / 2 + 8} ${y} V168`} strokeWidth="1" />
            <path d={`M${240 + w / 2 + 4} ${y} h8 M${240 + w / 2 + 4} 168 h8`} strokeWidth="1" />
          </motion.g>
        )}
      </AnimatePresence>

      {/* Túnel (marco delantero) */}
      <path d="M140 172 V58 Q140 24 174 24 H306 Q340 24 340 58 V172 H330 V60 Q330 34 304 34 H176 Q150 34 150 60 V172Z" fill="url(#esc-tunel)" />
      <rect x="214" y="27" width="52" height="4" rx="2" fill={rechazado ? "var(--destructive)" : fase === "listo" ? "var(--ok)" : enTunel ? "var(--turquesa)" : "oklch(0.45 0.03 245)"} style={{ transition: "fill 200ms" }} />
      <text x="240" y="18" textAnchor="middle" fontSize="9" fontWeight="700" letterSpacing="2.5" fill="oklch(0.75 0.03 240)">ZYNTRA · INGRESO A BODEGA</text>
      {fase === "listo" && (
        <motion.g initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} style={{ transformOrigin: "410px 80px" }}>
          <circle cx="410" cy="80" r="22" fill={rechazado ? "var(--destructive)" : "var(--ok)"} />
          {rechazado ? <path d="M401 71l18 18M419 71l-18 18" stroke="white" strokeWidth="4" strokeLinecap="round" />
            : <path d="M399 80l7 7 14-14" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        </motion.g>
      )}
    </svg>
  );
}

/** Insignia compacta con el resultado de un escaneo (para listas y detalle). */
export function ResultadoEscaneo({ ins }: { ins: Inspeccion }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold", ins.aprobada ? "bg-ok-suave text-ok" : "bg-destructive/10 text-destructive")}>
      {ins.aprobada ? <Check className="size-3.5" aria-hidden="true" /> : <ShieldAlert className="size-3.5" aria-hidden="true" />}{ins.id}
    </span>
  );
}
