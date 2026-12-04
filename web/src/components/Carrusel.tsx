/* Portada: un tipo de envío por diapositiva, en estilo editorial claro. */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationFrame, useMotionValue, useReducedMotion, type PanInfo } from "motion/react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Map as MapIcon, Pause, Play } from "lucide-react";
import { lempiras } from "@/lib/formato";
import type { Catalogo, TipoEnvio } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { TONO_TIPO } from "@/lib/tonos";
import { Foto } from "./Foto";
import { Button } from "./ui/button";

const DURACION = 7000; // ms por diapositiva
const ORDEN: TipoEnvio[] = ["nacional", "express", "internacional"];
const pct = (tasa: string) => `${(Number(tasa) * 100).toLocaleString("es-HN")} %`;
const SALIDA = [0.23, 1, 0.32, 1] as const; // ease-out fuerte

const DIAPOSITIVA: Record<TipoEnvio, { nombre: string; titulo: string; texto: string; puntos: (t: Catalogo["tipos"][number]) => string[] }> = {
  nacional: {
    nombre: "Nacional",
    titulo: "Todo Honduras, de la sucursal a la puerta",
    texto: "Para enviar a cualquier ciudad del país con rastreo en cada etapa.",
    puntos: (t) => ["Llega a cualquier ciudad de Honduras", "El cliente recibe un aviso en cada cambio", `Seguro opcional del ${pct(t.tasa_seguro)} del valor`],
  },
  express: {
    nombre: "Express",
    titulo: "Cuando el paquete tiene que llegar ya",
    texto: "Prioridad en ruta dentro de Honduras para lo que no puede esperar.",
    puntos: (t) => ["Va primero en la ruta", "Paquetes de hasta 30 kg", `Seguro opcional del ${pct(t.tasa_seguro)} del valor`],
  },
  internacional: {
    nombre: "Internacional",
    titulo: "De Honduras al resto del mundo",
    texto: "Envíos al extranjero que pasan por aduana, con cada paso a la vista.",
    puntos: (t) => ["La aduana aparece en el rastreo", "Exige declarar el valor del contenido", `Seguro opcional del ${pct(t.tasa_seguro)} del valor`],
  },
};

export function CarruselTipos({ catalogo, enCamino, onCotizar, onVerMapa }: {
  catalogo: Catalogo;
  enCamino: Record<TipoEnvio, number> | null;
  onCotizar: (t: TipoEnvio) => void;
  onVerMapa: (t: TipoEnvio) => void;
}) {
  const quieto = useReducedMotion();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [detenido, setDetenido] = useState(!!quieto); // con movimiento reducido no avanza solo
  const [encima, setEncima] = useState(false);
  const [foco, setFoco] = useState(false);
  const [oculta, setOculta] = useState(false);
  const progreso = useMotionValue(0);
  const raiz = useRef<HTMLElement>(null);

  const tipos = ORDEN.map((id) => catalogo.tipos.find((t) => t.id === id)!).filter(Boolean);
  const total = tipos.length;
  const pausado = detenido || encima || foco || oculta;

  const elegir = (n: number) => { if (n === i) return; setDir(n > i ? 1 : -1); setI(n); progreso.set(0); };
  const mover = (paso: 1 | -1) => { setDir(paso); setI((p) => (p + paso + total) % total); progreso.set(0); };

  const enPausa = useRef(pausado);
  enPausa.current = pausado;
  useAnimationFrame((_, delta) => {
    if (enPausa.current) return;
    const p = progreso.get() + Math.min(delta, 100) / DURACION;
    if (p >= 1) mover(1); else progreso.set(p);
  });
  // Pestaña oculta o portada fuera de la vista: no tiene sentido seguir avanzando.
  useEffect(() => {
    let fuera = false;
    const actualizar = () => setOculta(fuera || document.hidden);
    document.addEventListener("visibilitychange", actualizar);
    const io = new IntersectionObserver(([e]) => { fuera = !e.isIntersecting; actualizar(); }, { threshold: 0.2 });
    if (raiz.current) io.observe(raiz.current);
    return () => { document.removeEventListener("visibilitychange", actualizar); io.disconnect(); };
  }, []);

  const soltar = (_: unknown, info: PanInfo) => {
    // Un gesto rápido basta: se mira la velocidad, no solo la distancia.
    if (info.offset.x < -50 || info.velocity.x < -400) mover(1);
    else if (info.offset.x > 50 || info.velocity.x > 400) mover(-1);
  };

  const t = tipos[i];
  const d = DIAPOSITIVA[t.id];
  const tono = TONO_TIPO[t.id];

  return (
    <section ref={raiz} aria-roledescription="carrusel" aria-label="Tipos de envío" className="relative overflow-hidden bg-background"
      onPointerEnter={(e) => e.pointerType === "mouse" && setEncima(true)} onPointerLeave={() => setEncima(false)}
      onFocus={() => setFoco(true)} onBlur={(e) => { if (!raiz.current?.contains(e.relatedTarget as Node)) setFoco(false); }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); mover(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); }
      }}>
      {/* Retícula de puntos muy suave detrás de todo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 [background-image:radial-gradient(color-mix(in_oklch,var(--foreground)_10%,transparent)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />

      <div className="relative mx-auto grid w-full max-w-[1320px] grid-cols-1 items-center gap-10 px-4 pt-8 pb-12 sm:px-6 md:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:px-8 lg:pt-20 lg:pb-20">
        {/* Texto */}
        <div className="order-2 lg:order-1" aria-live={pausado ? "polite" : "off"}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={t.id} role="group" aria-roledescription="diapositiva" aria-label={`${i + 1} de ${total}: envío ${d.nombre.toLowerCase()}`}
              initial={{ opacity: 0, y: 10, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -6, filter: "blur(4px)", transition: { duration: 0.14, ease: SALIDA } }}
              transition={{ duration: 0.38, ease: SALIDA }}>
              <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold tracking-wide uppercase", tono.texto)}>
                <span className={cn("size-2 rounded-full", tono.brillo)} aria-hidden="true" />
                Envío {d.nombre.toLowerCase()}
                {enCamino && (
                  <span className="flex items-center gap-1.5 text-xs font-semibold tracking-normal text-muted-foreground normal-case">
                    <span className="pulso relative size-1.5 rounded-full bg-ok text-ok" aria-hidden="true" />{enCamino[t.id]} en camino ahora
                  </span>
                )}
              </p>
              <h1 className="mt-4 text-[2.5rem] leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-6xl xl:text-[4.25rem]">{d.titulo}</h1>
              <p className="mt-5 max-w-lg text-lg text-muted-foreground">{d.texto}</p>
              <ul className="mt-6 grid gap-2 text-[0.9375rem]">
                {d.puntos(t).map((p) => (
                  <li key={p} className="flex items-start gap-2.5"><span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", tono.fondo)}><Check className={cn("size-3.5", tono.texto)} aria-hidden="true" /></span>{p}</li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button size="lg" onClick={() => onCotizar(t.id)}>Cotizar envío {d.nombre.toLowerCase()}<ArrowRight aria-hidden="true" /></Button>
                <button onClick={() => onVerMapa(t.id)}
                  className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-foreground/80 transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.97]">
                  <MapIcon className="size-4" aria-hidden="true" />Ver sucursales
                </button>
              </div>
              <p className="num mt-6 text-sm text-muted-foreground">Desde <b className="font-semibold text-foreground">{lempiras(t.fija)}</b> + {lempiras(t.por_kg)} por kg</p>
            </motion.div>
          </AnimatePresence>

          {/* Controles */}
          <div className="mt-10 flex items-center gap-4">
            <div className="flex flex-1 gap-3" role="tablist" aria-label="Elegir tipo de envío">
              {tipos.map((x, n) => (
                <button key={x.id} role="tab" aria-selected={n === i} aria-label={`Envío ${DIAPOSITIVA[x.id].nombre.toLowerCase()}`}
                  onClick={() => elegir(n)} className="group flex min-h-11 flex-1 cursor-pointer flex-col justify-center gap-2 text-left">
                  <span className={cn("text-xs font-semibold transition-colors duration-150", n === i ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>
                    <span className="num">{String(n + 1).padStart(2, "0")}</span><span className="hidden sm:inline"> · {DIAPOSITIVA[x.id].nombre}</span>
                  </span>
                  <span className="relative h-0.5 overflow-hidden rounded-full bg-border">
                    {/* Progreso con scaleX: no recalcula el layout en cada cuadro */}
                    {n === i && <motion.span className={cn("absolute inset-0 origin-left rounded-full", TONO_TIPO[x.id].solido)} style={{ scaleX: detenido ? 1 : progreso }} />}
                    {n < i && <span className="absolute inset-0 rounded-full bg-foreground/30" />}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button onClick={() => setDetenido((v) => !v)} aria-label={detenido ? "Reanudar el carrusel" : "Pausar el carrusel"}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground transition-[color,background-color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.94]">
                {detenido ? <Play className="size-4" /> : <Pause className="size-4" />}
              </button>
              <button onClick={() => mover(-1)} aria-label="Tipo anterior" className="grid size-11 cursor-pointer place-items-center rounded-full border transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.94]"><ChevronLeft className="size-5" /></button>
              <button onClick={() => mover(1)} aria-label="Tipo siguiente" className="grid size-11 cursor-pointer place-items-center rounded-full border transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.94]"><ChevronRight className="size-5" /></button>
            </div>
          </div>
        </div>

        {/* Imagen: se puede deslizar para cambiar de tipo */}
        <motion.div className="relative order-1 cursor-grab touch-pan-y active:cursor-grabbing lg:order-2"
          drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.12} onDragEnd={soltar}>
          {/* Brillos del color del tipo: cambian con cada diapositiva */}
          <div aria-hidden="true" className={cn("pointer-events-none absolute -top-10 -right-8 size-64 rounded-full opacity-35 blur-3xl transition-colors duration-700", tono.brillo)} />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-12 -left-10 size-56 rounded-full bg-turquesa opacity-25 blur-3xl" />
          <div className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-noche shadow-[0_30px_60px_-30px_oklch(0.25_0.05_245/0.45)] ring-1 ring-black/5 lg:aspect-[5/4.4]">
            <AnimatePresence initial={false} custom={dir}>
              <motion.div key={t.id} custom={dir} className="absolute inset-0"
                variants={{ entra: (s: number) => ({ opacity: 0, scale: 1.04, x: s * 24 }), centro: { opacity: 1, scale: 1, x: 0 }, sale: { opacity: 0, transition: { duration: 0.3, ease: SALIDA } } }}
                initial="entra" animate="centro" exit="sale" transition={{ duration: 0.6, ease: SALIDA }}>
                {/* Acercamiento lento (Ken Burns) para que la foto no se sienta estática */}
                <div className="foto-lenta absolute inset-0"><Foto nombre={t.id} prioridad={i === 0} sizes="(min-width: 1024px) 52vw, 100vw" /></div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" aria-hidden="true" />
              </motion.div>
            </AnimatePresence>
          </div>
          {/* Ficha flotante de tarifa */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={t.id} aria-hidden="true"
              initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.35, delay: 0.12, ease: SALIDA }}
              className="absolute -bottom-5 left-4 hidden items-center gap-3 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur sm:flex lg:-left-6">
              <span className={cn("grid size-9 place-items-center rounded-lg text-sm font-bold", tono.fondo, tono.texto)}><Check className="size-4" /></span>
              <span>
                <span className="block text-xs text-muted-foreground">Envío {d.nombre.toLowerCase()} desde</span>
                <span className="num block font-bold">{lempiras(t.fija)}</span>
              </span>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
