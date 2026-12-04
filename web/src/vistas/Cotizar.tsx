/* Cotizador para clientes. En lugar de un formulario, una frase que se completa:
   «Quiero enviar [una caja chica] desde [Tegucigalpa] hasta [La Ceiba] por envío [express]».
   Cada hueco abre un menú, el precio responde al instante sobre la foto del tipo elegido,
   y más abajo se afinan las medidas y se ve el precio armado como una suma. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowRight, Check, ChevronDown, Equal, Plus, ScanLine, ShieldCheck, Wine } from "lucide-react";
import { api } from "@/lib/api";
import { lempiras } from "@/lib/formato";
import type { Catalogo, Costo, TipoEnvio } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Contador } from "@/components/Comun";
import { Foto } from "@/components/Foto";
import { Paso, PesoCobrado, PlanoCaja } from "@/components/Medidor";
import { CIUDADES, MapaRed } from "@/components/Mapa";
import { Menu, MenuContent, MenuEtiqueta, MenuItem, MenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const TIPOS: TipoEnvio[] = ["nacional", "express", "internacional"];
const DETALLE: Record<TipoEnvio, string> = { nacional: "A cualquier ciudad del país", express: "Primero en la ruta, hasta 30 kg", internacional: "Al extranjero, pasa por aduana" };
const PAISES = ["Estados Unidos", "México", "Guatemala", "El Salvador", "Nicaragua", "Costa Rica", "España", "Canadá"];
const DESTINOS = Object.keys(CIUDADES);
const PRESETS = [
  { id: "sobre", frase: "un sobre", nombre: "Sobre", detalle: "Documentos · 0.5 kg", peso: 0.5, alto: 3, ancho: 24, largo: 32 },
  { id: "chica", frase: "una caja chica", nombre: "Caja chica", detalle: "Zapatos, ropa · 2 kg", peso: 2, alto: 12, ancho: 20, largo: 28 },
  { id: "mediana", frase: "una caja mediana", nombre: "Caja mediana", detalle: "Electrodoméstico chico · 6 kg", peso: 6, alto: 28, ancho: 32, largo: 42 },
  { id: "grande", frase: "una caja grande", nombre: "Caja grande", detalle: "Mudanza, varios artículos · 15 kg", peso: 15, alto: 45, ancho: 50, largo: 60 },
];
// Colores legibles sobre la foto oscura (claros) y sobre fondo claro (oscuros).
const CLARO: Record<TipoEnvio, string> = { nacional: "oklch(0.82 0.12 215)", express: "oklch(0.84 0.15 70)", internacional: "oklch(0.8 0.11 290)" };
const ACENTO: Record<TipoEnvio, string> = { nacional: "var(--primary)", express: "var(--naranja)", internacional: "var(--violeta)" };
const SALIDA = [0.23, 1, 0.32, 1] as const;

type Cotizaciones = Partial<Record<TipoEnvio, Costo | string>>;

export function Cotizar({ catalogo, tipoInicial }: { catalogo: Catalogo; tipoInicial?: string }) {
  const valido = (t?: string): t is TipoEnvio => !!t && TIPOS.includes(t as TipoEnvio);
  const [tipo, setTipo] = useState<TipoEnvio>(valido(tipoInicial) ? tipoInicial : "nacional");
  const [origen, setOrigen] = useState(catalogo.sucursales[0]?.id ?? 1);
  const [destino, setDestino] = useState("La Ceiba");
  const [pais, setPais] = useState("Estados Unidos");
  const [m, setM] = useState({ peso: 2, alto: 12, ancho: 20, largo: 28 });
  const [fragil, setFragil] = useState(false);
  const [asegurar, setAsegurar] = useState(false);
  const [valor, setValor] = useState("");
  const [cot, setCot] = useState<Cotizaciones>({});
  const ajustes = useRef<HTMLElement>(null);

  useEffect(() => { if (valido(tipoInicial)) setTipo(tipoInicial); }, [tipoInicial]); // eslint-disable-line react-hooks/exhaustive-deps

  const sucursal = catalogo.sucursales.find((s) => s.id === origen) ?? catalogo.sucursales[0];
  const intl = tipo === "internacional";
  const preset = PRESETS.find((p) => p.peso === m.peso && p.alto === m.alto && p.ancho === m.ancho && p.largo === m.largo);
  const hacia = intl ? pais || "el extranjero" : destino;
  // El destino nunca puede ser la misma ciudad de salida.
  useEffect(() => { if (destino === sucursal.ciudad) setDestino(DESTINOS.find((c) => c !== sucursal.ciudad) ?? destino); }, [sucursal.ciudad, destino]);

  // El mismo paquete con los tres tipos a la vez, para compararlos.
  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await Promise.all(TIPOS.map(async (x) => {
        try {
          return [x, await api<Costo>("/api/cotizar", { method: "POST", body: {
            tipo: x, sucursal_origen: origen, pais_destino: x === "internacional" ? pais : "", direccion_destino: destino, asegurar,
            paquetes: [{ contenido: "Cotización", peso_kg: m.peso, alto_cm: m.alto, ancho_cm: m.ancho, largo_cm: m.largo,
              valor_declarado: valor || (x === "internacional" ? "100" : "0"), fragil }],
          } })] as const;
        } catch (e) { return [x, (e as Error).message] as const; }
      }));
      setCot(Object.fromEntries(r));
    }, 180);
    return () => clearTimeout(t);
  }, [origen, destino, pais, m, fragil, asegurar, valor]);

  const actual = cot[tipo];
  const costo = typeof actual === "object" ? actual : null;
  const error = typeof actual === "string" ? actual : null;
  const volumetrico = (m.alto * m.ancho * m.largo) / 5000;
  const tarifa = catalogo.tipos.find((x) => x.id === tipo);
  const envioMapa = useMemo(() => ({
    guia: "cotizar", tipo, estado: "En tránsito" as const, origen: sucursal.ciudad, destino: intl ? "" : destino, pais_destino: intl ? pais : "Honduras",
  }), [tipo, sucursal.ciudad, destino, pais, intl]);
  const bajarAjustes = () => setTimeout(() => ajustes.current?.scrollIntoView({ behavior: "smooth" }), 60);

  return (
    <div style={{ "--acento": ACENTO[tipo], "--claro": CLARO[tipo] } as React.CSSProperties}>
      {/* ---------- La frase, sobre la foto del tipo ---------- */}
      <section className="relative isolate overflow-hidden bg-noche text-white">
        <AnimatePresence initial={false}>
          <motion.div key={tipo} className="absolute inset-0 -z-10" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: SALIDA }}>
            <Foto nombre={tipo} prioridad decorativa sizes="100vw" />
          </motion.div>
        </AnimatePresence>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-noche via-noche/85 to-noche/30" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-noche/70 to-transparent" />

        <div className="mx-auto grid w-full max-w-[1320px] items-end gap-10 px-4 pt-14 pb-14 sm:px-6 lg:min-h-[min(46rem,calc(100dvh-4rem))] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:px-8 lg:pt-20 lg:pb-20">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[var(--claro)] uppercase">
              <span className="h-0.5 w-6 rounded-full bg-current" aria-hidden="true" />Cotizador · toque lo subrayado para cambiarlo
            </p>
            <h1 className="mt-6 text-[2.15rem] leading-[1.18] font-extrabold tracking-[-0.025em] sm:text-5xl sm:leading-[1.15] xl:text-[3.6rem]">
              Quiero enviar{" "}
              <Hueco etiqueta="Qué envía" valor={preset?.frase ?? `un paquete de ${m.peso} kg`}>
                <MenuEtiqueta>¿Qué envía?</MenuEtiqueta>
                {PRESETS.map((p) => (
                  <MenuItem key={p.id} onSelect={() => setM({ peso: p.peso, alto: p.alto, ancho: p.ancho, largo: p.largo })} className="py-2">
                    <span><span className="block font-semibold">{p.nombre}</span><span className="block text-xs text-muted-foreground">{p.detalle}</span></span>
                    {preset?.id === p.id && <Check className="ml-auto !text-primary" />}
                  </MenuItem>
                ))}
                <MenuItem onSelect={bajarAjustes}>Otras medidas…</MenuItem>
              </Hueco>{" "}
              desde{" "}
              <Hueco etiqueta="Sucursal de salida" valor={sucursal.ciudad}>
                <MenuEtiqueta>Lo dejo en la sucursal de</MenuEtiqueta>
                {catalogo.sucursales.map((s) => (
                  <MenuItem key={s.id} onSelect={() => setOrigen(s.id)} className="py-2">
                    <span><span className="block font-semibold">{s.ciudad}</span><span className="block text-xs text-muted-foreground">{s.direccion}</span></span>
                    {s.id === origen && <Check className="ml-auto !text-primary" />}
                  </MenuItem>
                ))}
              </Hueco>{" "}
              hasta{" "}
              <Hueco etiqueta="Destino" valor={hacia}>
                {intl ? (<>
                  <MenuEtiqueta>País de destino</MenuEtiqueta>
                  {PAISES.map((p) => <MenuItem key={p} onSelect={() => setPais(p)}>{p}{p === pais && <Check className="ml-auto !text-primary" />}</MenuItem>)}
                </>) : (<>
                  <MenuEtiqueta>Ciudad de destino</MenuEtiqueta>
                  {DESTINOS.filter((c) => c !== sucursal.ciudad).map((c) => <MenuItem key={c} onSelect={() => setDestino(c)}>{c}{c === destino && <Check className="ml-auto !text-primary" />}</MenuItem>)}
                </>)}
              </Hueco>{" "}
              por envío{" "}
              <Hueco etiqueta="Tipo de envío" valor={tipo}>
                <MenuEtiqueta>Tipo de envío</MenuEtiqueta>
                {TIPOS.map((x) => (
                  <MenuItem key={x} onSelect={() => setTipo(x)} className="py-2">
                    <span><span className="block font-semibold capitalize">{x}</span><span className="block text-xs text-muted-foreground">{DETALLE[x]}</span></span>
                    {x === tipo && <Check className="ml-auto !text-primary" />}
                  </MenuItem>
                ))}
              </Hueco>.
            </h1>

            <div className="mt-10 flex flex-wrap gap-3">
              <a href="#/autoservicio" className="flex h-12 items-center gap-2 rounded-xl bg-[var(--claro)] px-5 font-bold text-noche transition-[filter,transform] duration-150 ease-out hover:brightness-110 active:scale-[0.97]">
                Enviarlo en autoservicio<ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <button onClick={bajarAjustes}
                className="flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-white/25 px-5 font-semibold text-white/90 backdrop-blur transition-[background-color,transform] duration-150 ease-out hover:bg-white/10 active:scale-[0.97]">
                Ajustar medidas<ArrowDown className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Precio */}
          <div className="rounded-3xl border border-white/15 bg-white/8 p-6 backdrop-blur-xl" aria-live="polite">
            <p className="text-sm font-semibold text-white/70">Le cuesta aproximadamente</p>
            {error ? <p className="mt-3 text-lg font-semibold text-[oklch(0.82_0.12_25)]">{error}</p>
              : <Contador valor={Number(costo?.total ?? 0)} formato={lempiras} className="mt-1 block text-6xl font-extrabold tracking-[-0.04em] text-white" />}
            <p className="mt-2 text-sm text-white/60">Se cobra por {Math.max(m.peso, volumetrico).toFixed(2)} kg. El precio final lo da el escáner de la sucursal.</p>
            <div className="mt-5 grid gap-1.5 border-t border-white/15 pt-4">
              {TIPOS.map((x) => {
                const c = cot[x];
                return (
                  <button key={x} onClick={() => setTipo(x)} aria-pressed={x === tipo}
                    className={cn("flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150", x === tipo ? "bg-white/15" : "hover:bg-white/8")}>
                    <span className="size-2 rounded-full" style={{ background: CLARO[x] }} aria-hidden="true" />
                    <span className="font-semibold capitalize">{x}</span>
                    <span className="num ml-auto font-semibold">{typeof c === "object" ? lempiras(c.total) : <span className="text-xs font-normal text-white/50">{typeof c === "string" ? "no aplica" : "…"}</span>}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- El precio, armado ---------- */}
      {costo && (
        <section aria-labelledby="titulo-suma" className="border-b bg-superficie">
          <div className="mx-auto w-full max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="titulo-suma" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Así se arma el precio</h2>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {costo.desglose.map((d, i) => (
                <div key={d.concepto.split(" (")[0]} className="flex items-center gap-2">
                  {i > 0 && <Plus className="size-5 shrink-0 text-muted-foreground" aria-label="más" />}
                  <motion.div layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, ease: SALIDA }} className="rounded-2xl border bg-card px-5 py-4">
                    <div className="text-xs font-semibold text-muted-foreground">{d.concepto}</div>
                    <div className="num mt-1 text-2xl font-extrabold tracking-tight">{lempiras(d.monto)}</div>
                  </motion.div>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Equal className="size-5 shrink-0 text-muted-foreground" aria-label="igual a" />
                <div className="rounded-2xl bg-[var(--acento)] px-6 py-4 text-white dark:text-background">
                  <div className="text-xs font-semibold opacity-80">Total estimado</div>
                  <div className="num mt-1 text-2xl font-extrabold tracking-tight">{lempiras(costo.total)}</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---------- Medidas: plano de la caja sobre la báscula ---------- */}
      <section ref={ajustes} aria-labelledby="titulo-ajustes" className="scroll-mt-16">
        <div className="mx-auto w-full max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[var(--acento)] uppercase"><span className="h-0.5 w-6 rounded-full bg-current" aria-hidden="true" />Su paquete</p>
              <h2 id="titulo-ajustes" className="mt-3 text-3xl font-extrabold tracking-[-0.025em] sm:text-4xl">Medidas exactas</h2>
              <p className="mt-2 text-muted-foreground">Escriba o ajuste cada medida. El dibujo y el precio cambian al momento.</p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tamaños comunes">
              {PRESETS.map((p) => {
                const on = preset?.id === p.id;
                return (
                  <button key={p.id} type="button" aria-pressed={on} onClick={() => setM({ peso: p.peso, alto: p.alto, ancho: p.ancho, largo: p.largo })}
                    className={cn("h-10 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.96]",
                      on ? "border-transparent bg-[var(--acento)] text-white dark:text-background" : "bg-card hover:bg-muted")}>{p.nombre}</button>
                );
              })}
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            {/* Plano */}
            <div className="relative overflow-hidden rounded-3xl border bg-superficie">
              <div aria-hidden="true" className="absolute inset-0 [background-image:linear-gradient(color-mix(in_oklch,var(--foreground)_6%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklch,var(--foreground)_6%,transparent)_1px,transparent_1px)] [background-size:24px_24px]" />
              <div className="relative px-4 pt-6 pb-2 sm:px-8">
                <PlanoCaja m={m} fragil={fragil} acento={ACENTO[tipo]} />
              </div>
              <p className="relative flex items-center justify-between gap-3 border-t bg-card/70 px-5 py-3 text-xs text-muted-foreground backdrop-blur">
                <span>Vista a escala de la caja · las cotas usan el color de cada medida</span>
                <span className="num font-semibold text-foreground">{(m.largo * m.ancho * m.alto / 1000).toFixed(1)} litros</span>
              </p>
            </div>

            {/* Controles */}
            <div className="grid gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Paso tipo="largo" etiqueta="Largo" unidad="cm" valor={m.largo} min={1} max={Number(catalogo.limites.lado_cm)} paso={1} onCambio={(f) => setM((x) => ({ ...x, largo: f(x.largo) }))} />
                <Paso tipo="ancho" etiqueta="Ancho" unidad="cm" valor={m.ancho} min={1} max={Number(catalogo.limites.lado_cm)} paso={1} onCambio={(f) => setM((x) => ({ ...x, ancho: f(x.ancho) }))} />
                <Paso tipo="alto" etiqueta="Alto" unidad="cm" valor={m.alto} min={1} max={Number(catalogo.limites.lado_cm)} paso={1} onCambio={(f) => setM((x) => ({ ...x, alto: f(x.alto) }))} />
                <Paso tipo="peso" etiqueta="Peso" unidad="kg" valor={m.peso} min={0.1} max={Number(catalogo.limites.peso_kg)} paso={0.1} onCambio={(f) => setM((x) => ({ ...x, peso: f(x.peso) }))} />
              </div>
              <PesoCobrado m={m} />
              <p className="text-xs text-muted-foreground">Límites por paquete: {Number(catalogo.limites.peso_kg)} kg y {Number(catalogo.limites.lado_cm)} cm por lado.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Protección y ruta ---------- */}
      <section aria-labelledby="titulo-proteccion" className="border-t bg-superficie">
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div>
            <h2 id="titulo-proteccion" className="text-3xl font-extrabold tracking-[-0.025em] sm:text-4xl">Protección</h2>
            <p className="mt-2 text-muted-foreground">Opcional. Se suma al precio solo si lo elige.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Opcion on={fragil} onCambio={setFragil} icono={Wine} titulo="Manejo frágil" detalle={`Se manipula aparte. + ${lempiras(tarifa?.recargo_fragil ?? "0")}`} />
              <Opcion on={asegurar} onCambio={setAsegurar} icono={ShieldCheck} titulo="Seguro" detalle={`${(Number(tarifa?.tasa_seguro ?? 0) * 100).toLocaleString("es-HN")} % del valor declarado`} />
            </div>
            <AnimatePresence initial={false}>
              {(asegurar || intl) && (
                <motion.label initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: SALIDA }} className="mt-4 block overflow-hidden">
                  <span className="mb-1.5 block text-sm font-semibold text-muted-foreground">Valor del contenido (L){intl && " · lo pide la aduana"}</span>
                  <Input type="number" inputMode="decimal" min="0" value={valor} placeholder={intl ? "100" : "0"} onChange={(e) => setValor(e.target.value)} className="h-12 max-w-xs text-lg" />
                </motion.label>
              )}
            </AnimatePresence>
          </div>
          <div>
            <div className="overflow-hidden rounded-3xl border bg-card shadow-[0_24px_48px_-32px_oklch(0.25_0.05_245/0.5)]">
              <div className="flex items-center justify-between border-b px-5 py-3 text-sm">
                <span className="font-semibold">{sucursal.ciudad} <ArrowRight className="inline size-3.5 text-muted-foreground" aria-hidden="true" /> {hacia}</span>
                <span className="rounded-full bg-[var(--acento)] px-2.5 py-0.5 text-xs font-bold capitalize text-white dark:text-background">{tipo}</span>
              </div>
              <MapaRed envios={[envioMapa]} />
            </div>
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <ScanLine className="mt-0.5 size-4 shrink-0" aria-hidden="true" />En la sucursal el paquete pasa por el escáner: lo pesa, lo mide y lo revisa con rayos X. Con esa lectura se fija el precio final.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Hueco de la frase: palabra subrayada que abre un menú para cambiarla. */
function Hueco({ etiqueta, valor, children }: { etiqueta: string; valor: string; children: React.ReactNode }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button aria-label={`${etiqueta}: ${valor}. Cambiar`}
          className="group -mx-1 inline cursor-pointer rounded-lg px-1 text-[var(--claro)] underline decoration-dashed decoration-[0.07em] underline-offset-[0.16em] transition-[background-color] duration-150 hover:bg-white/10 hover:decoration-solid data-[state=open]:bg-white/10 data-[state=open]:decoration-solid">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={valor} className="inline-block" initial={{ opacity: 0, y: "0.3em", filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: "-0.3em", transition: { duration: 0.12 } }} transition={{ duration: 0.3, ease: SALIDA }}>{valor}</motion.span>
          </AnimatePresence>
          <ChevronDown className="ml-1 inline size-[0.45em] align-middle opacity-70 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
        </button>
      </MenuTrigger>
      <MenuContent align="start" className="max-h-80 w-72 overflow-y-auto text-base">{children}</MenuContent>
    </Menu>
  );
}


function Opcion({ on, onCambio, icono: Icono, titulo, detalle }: { on: boolean; onCambio: (v: boolean) => void; icono: typeof Wine; titulo: string; detalle: string }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border-2 bg-card p-4 transition-[border-color] duration-200", on ? "border-[var(--acento)]" : "border-border hover:border-input")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl transition-colors duration-200", on ? "bg-[var(--acento)] text-white dark:text-background" : "bg-muted text-muted-foreground")}>
        <Icono className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1"><strong className="block">{titulo}</strong><span className="text-sm text-muted-foreground">{detalle}</span></span>
      <Switch checked={on} onCheckedChange={onCambio} aria-label={titulo} />
    </label>
  );
}

