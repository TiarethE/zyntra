/* Estación de medidas del cotizador: la caja dibujada como plano técnico sobre una báscula,
   con cotas de colores, y controles grandes «− valor +» del mismo color que cada cota. */
import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Medidas { peso: number; alto: number; ancho: number; largo: number }

// Cada medida tiene su color, igual en el dibujo y en su control.
const COLOR = { largo: "var(--primary)", ancho: "var(--naranja)", alto: "var(--violeta)", peso: "var(--foreground)" } as const;
const TEXTO = { largo: "text-primary", ancho: "text-naranja", alto: "text-violeta", peso: "text-foreground" } as const;

/** Mueve los números con suavidad hacia el valor nuevo (sin animar si se pidió menos movimiento). */
function useSuave(objetivo: Medidas) {
  const quieto = useReducedMotion();
  const [v, setV] = useState(objetivo);
  const actual = useRef(objetivo);
  useEffect(() => {
    if (quieto) { actual.current = objetivo; setV(objetivo); return; }
    const desde = actual.current;
    const c = animate(0, 1, {
      duration: 0.45, ease: [0.23, 1, 0.32, 1],
      onUpdate: (u) => {
        const x = { peso: desde.peso + (objetivo.peso - desde.peso) * u, alto: desde.alto + (objetivo.alto - desde.alto) * u,
          ancho: desde.ancho + (objetivo.ancho - desde.ancho) * u, largo: desde.largo + (objetivo.largo - desde.largo) * u };
        actual.current = x; setV(x);
      },
    });
    return () => c.stop();
  }, [objetivo.peso, objetivo.alto, objetivo.ancho, objetivo.largo, quieto]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** Plano de la caja sobre la báscula. */
export function PlanoCaja({ m, fragil, acento }: { m: Medidas; fragil: boolean; acento: string }) {
  const d = useSuave(m);
  const W = 420, Hh = 330;
  // Proyección isométrica: x = largo (hacia la derecha), y = ancho (hacia la izquierda), z = alto.
  const L = Math.max(d.largo, 1), A = Math.max(d.ancho, 1), H = Math.max(d.alto, 1);
  const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
  // Escala para que cualquier caja llene el plano sin salirse.
  const s = Math.min(185 / ((L + A) * s30 + H), 270 / ((L + A) * c30));
  const cx = W / 2 - ((L - A) * c30 * s) / 2;
  const P = (x: number, y: number, z: number): [number, number] => [cx + (x - y) * s * c30, 248 + ((x + y) - (L + A)) * s * s30 - z * s];
  const pts = (...q: [number, number, number][]) => q.map((p) => P(...p).map((n) => n.toFixed(1)).join(",")).join(" ");
  const [lx, ly] = P(L, A, 0);

  // Cotas
  const off = 14 / s; // separación de la cota respecto a la arista, en unidades de la caja
  const cotaLargo = [P(0, A + off, 0), P(L, A + off, 0)] as const;
  const cotaAncho = [P(L + off, 0, 0), P(L + off, A, 0)] as const;
  const cotaAlto = [P(0, A + off, 0), P(0, A + off, H)] as const;
  const medio = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const linea = (a: readonly [number, number], b: readonly [number, number]) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;

  // Báscula bajo la caja
  const m2 = 18 / s;
  const base = pts([-m2, -m2, 0], [L + m2, -m2, 0], [L + m2, A + m2, 0], [-m2, A + m2, 0]);
  const borde = pts([L + m2, -m2, 0], [L + m2, A + m2, 0], [L + m2, A + m2, -8 / s], [L + m2, -m2, -8 / s]);
  const borde2 = pts([-m2, A + m2, 0], [L + m2, A + m2, 0], [L + m2, A + m2, -8 / s], [-m2, A + m2, -8 / s]);

  const etiqueta = (x: number, y: number, texto: string, color: string) => (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <rect x={-27} y={-11} width={54} height={22} rx={11} fill="var(--card)" stroke={color} strokeWidth={1.5} />
      <text textAnchor="middle" dy="4" fontSize="11" fontWeight="700" fill={color} className="num">{texto}</text>
    </g>
  );
  const [mlx, mly] = medio(...cotaLargo), [max2, may] = medio(...cotaAncho), [mhx, mhy] = medio(...cotaAlto);

  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} className="block h-auto w-full" role="img"
      aria-label={`Caja de ${Math.round(m.largo)} por ${Math.round(m.ancho)} por ${Math.round(m.alto)} centímetros que pesa ${m.peso.toFixed(1)} kilos`}>
      {/* Báscula */}
      <polygon points={borde} fill="color-mix(in oklch, var(--foreground) 22%, transparent)" />
      <polygon points={borde2} fill="color-mix(in oklch, var(--foreground) 14%, transparent)" />
      <polygon points={base} fill="var(--card)" stroke="color-mix(in oklch, var(--foreground) 25%, transparent)" strokeWidth={1} />
      {/* Caja */}
      <polygon points={pts([L, 0, 0], [L, A, 0], [L, A, H], [L, 0, H])} fill="oklch(0.72 0.09 65)" stroke="oklch(0.48 0.08 60)" strokeWidth={1.2} strokeLinejoin="round" />
      <polygon points={pts([0, A, 0], [L, A, 0], [L, A, H], [0, A, H])} fill="oklch(0.8 0.09 70)" stroke="oklch(0.48 0.08 60)" strokeWidth={1.2} strokeLinejoin="round" />
      <polygon points={pts([0, 0, H], [L, 0, H], [L, A, H], [0, A, H])} fill="oklch(0.88 0.07 75)" stroke="oklch(0.48 0.08 60)" strokeWidth={1.2} strokeLinejoin="round" />
      {/* Cinta con el color del tipo */}
      <polygon points={pts([0, A * 0.42, H], [L, A * 0.42, H], [L, A * 0.58, H], [0, A * 0.58, H])} fill={acento} opacity={0.9} />
      <polygon points={pts([L, A * 0.42, H], [L, A * 0.58, H], [L, A * 0.58, H * 0.55], [L, A * 0.42, H * 0.55])} fill={acento} opacity={0.75} />
      {fragil && (
        <g transform={`translate(${((P(0, A, H / 2)[0] + P(L, A, H / 2)[0]) / 2).toFixed(1)} ${((P(0, A, H / 2)[1] + P(L, A, H / 2)[1]) / 2).toFixed(1)})`}>
          <rect x={-24} y={-9} width={48} height={18} rx={3} fill="var(--destructive)" />
          <text textAnchor="middle" dy="4" fontSize="9" fontWeight="800" fill="#fff" letterSpacing="1">FRÁGIL</text>
        </g>
      )}

      {/* Cotas */}
      <g strokeWidth={1.5} fill="none">
        <path d={linea(...cotaLargo)} stroke={COLOR.largo} />
        <path d={linea(...cotaAncho)} stroke={COLOR.ancho} />
        <path d={linea(...cotaAlto)} stroke={COLOR.alto} />
      </g>
      {[cotaLargo, cotaAncho, cotaAlto].map((c, i) => c.map((p, j) => (
        <circle key={`${i}-${j}`} cx={p[0]} cy={p[1]} r={3} fill={[COLOR.largo, COLOR.ancho, COLOR.alto][i]} />
      )))}
      {etiqueta(mlx - 6, mly + 16, `${Math.round(m.largo)} cm`, COLOR.largo)}
      {etiqueta(max2 + 14, may + 14, `${Math.round(m.ancho)} cm`, COLOR.ancho)}
      {etiqueta(mhx - 34, mhy, `${Math.round(m.alto)} cm`, COLOR.alto)}

      {/* Pantalla de la báscula */}
      <g transform={`translate(${(lx + 26).toFixed(1)} ${Math.min(Hh - 26, ly + 30).toFixed(1)})`}>
        <rect x={-46} y={-16} width={92} height={32} rx={8} fill="var(--noche)" />
        <text textAnchor="middle" dy="6" fontSize="17" fontWeight="700" fill="oklch(0.86 0.16 160)" className="num" letterSpacing="0.5">{d.peso.toFixed(1)} kg</text>
      </g>
    </svg>
  );
}

/** Control grande «− valor +» para una medida. */
export function Paso({ tipo, etiqueta, unidad, valor, min, max, paso, onCambio }: {
  tipo: keyof typeof COLOR; etiqueta: string; unidad: string; valor: number; min: number; max: number; paso: number;
  /** Recibe una función que calcula el valor nuevo a partir del actual (así los toques rápidos no se pierden). */
  onCambio: (calcular: (actual: number) => number) => void;
}) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => { setTexto(paso < 1 ? valor.toFixed(1) : String(valor)); }, [valor, paso]);
  const limpiar = (v: number) => Number((Math.round(Math.min(max, Math.max(min, v)) / paso) * paso).toFixed(2));
  const fijar = (v: number) => onCambio(() => limpiar(v));
  const sumar = (signo: 1 | -1) => onCambio((actual) => limpiar(actual + signo * paso));
  // Mantener presionado repite el paso: primero espera, luego acelera.
  const repetir = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soltar = () => { if (repetir.current) clearTimeout(repetir.current); repetir.current = null; };
  const presionar = (signo: 1 | -1) => {
    sumar(signo);
    let espera = 380;
    const otra = () => { sumar(signo); espera = Math.max(45, espera * 0.8); repetir.current = setTimeout(otra, espera); };
    repetir.current = setTimeout(otra, espera);
  };
  useEffect(() => soltar, []);
  const id = `medida-${tipo}`;
  const boton = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-muted text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-input active:scale-[0.92] disabled:cursor-default disabled:opacity-40";
  return (
    <div className="rounded-2xl border bg-card p-3.5">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
        <span className="h-3 w-1.5 rounded-full" style={{ background: COLOR[tipo] }} aria-hidden="true" />
        <span className={TEXTO[tipo]}>{etiqueta}</span>
      </label>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" className={boton} disabled={valor <= min} aria-label={`Menos ${etiqueta.toLowerCase()}`}
          onPointerDown={(e) => { if (e.button === 0) presionar(-1); }} onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sumar(-1); } }}><Minus className="size-4" /></button>
        <div className="relative min-w-0 flex-1">
          <input id={id} inputMode="decimal" value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={() => { const n = Number(texto.replace(",", ".")); if (n > 0) fijar(n); else setTexto(String(valor)); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "ArrowUp") { e.preventDefault(); sumar(1); }
              if (e.key === "ArrowDown") { e.preventDefault(); sumar(-1); }
            }}
            className="num h-11 w-full rounded-xl bg-transparent pr-9 text-center text-2xl font-extrabold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-sm text-muted-foreground">{unidad}</span>
        </div>
        <button type="button" className={boton} disabled={valor >= max} aria-label={`Más ${etiqueta.toLowerCase()}`}
          onPointerDown={(e) => { if (e.button === 0) presionar(1); }} onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sumar(1); } }}><Plus className="size-4" /></button>
      </div>
    </div>
  );
}

/** Explica con los números del paquete qué peso se cobra. */
export function PesoCobrado({ m, className }: { m: Medidas; className?: string }) {
  const vol = (m.alto * m.ancho * m.largo) / 5000;
  const ganaVol = vol > m.peso;
  return (
    <div className={cn("rounded-2xl bg-noche p-5 text-white", className)}>
      <p className="text-sm text-white/65">Se cobra por</p>
      <p className="num mt-0.5 text-3xl font-extrabold tracking-tight">{Math.max(vol, m.peso).toFixed(2)} kg <span className="text-base font-semibold text-white/70">{ganaVol ? "volumétrico" : "reales"}</span></p>
      <p className="num mt-3 text-sm text-white/75">
        <span style={{ color: "oklch(0.8 0.1 220)" }}>{Math.round(m.largo)}</span> × <span style={{ color: "oklch(0.84 0.13 65)" }}>{Math.round(m.ancho)}</span> × <span style={{ color: "oklch(0.8 0.11 290)" }}>{Math.round(m.alto)}</span> ÷ 5000 = <b className="text-white">{vol.toFixed(2)} kg</b>
        {" "}{ganaVol ? ">" : "≤"} {m.peso.toFixed(1)} kg reales
      </p>
      <p className="mt-2 text-xs text-white/55">{ganaVol ? "La caja ocupa más espacio del que pesa: se cobra por su volumen." : "La caja pesa más de lo que ocupa: se cobra por su peso real."}</p>
    </div>
  );
}
