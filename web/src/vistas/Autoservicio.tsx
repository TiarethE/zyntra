/* Autoservicio en sucursal: pantalla táctil donde el cliente hace todo solo.
   El paquete no se registra hasta que el escáner lo aprueba. */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Printer, ShieldCheck, X } from "lucide-react";
import { api } from "@/lib/api";
import { lempiras, TEXTO_TIPO } from "@/lib/formato";
import type { Catalogo, Costo, Detalle, TipoEnvio } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Contador } from "@/components/Comun";
import { EstacionEscaner, listo, paqueteEscaneoVacio, type PaqueteEscaneo } from "@/components/Escaner";
import { IlustracionTipo, Marca } from "@/components/Ilustraciones";
import { Foto } from "@/components/Foto";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const PASOS = ["Tipo", "Destino", "Paquete", "Sus datos", "Confirmar"] as const;
const PAISES = ["Estados Unidos", "México", "Guatemala", "El Salvador", "Nicaragua", "Costa Rica", "España", "Canadá"];
const INACTIVIDAD_MS = 120_000;
const CIERRE_RECIBO_S = 60;
const SALIDA = [0.23, 1, 0.32, 1] as const;

interface Datos {
  tipo: TipoEnvio | null; direccion: string; pais: string; asegurar: boolean; acepta: boolean;
  cliente: { nombre: string; email: string; telefono: string }; paquete: PaqueteEscaneo;
}
const vacio = (): Datos => ({
  tipo: null, direccion: "", pais: "", asegurar: false, acepta: false,
  cliente: { nombre: "", email: "", telefono: "" }, paquete: paqueteEscaneoVacio(),
});

export function Autoservicio({ catalogo, sucursalId }: { catalogo: Catalogo; sucursalId?: string }) {
  const sucursal = catalogo.sucursales.find((s) => String(s.id) === sucursalId) ?? catalogo.sucursales[0];
  const [paso, setPaso] = useState(-1); // -1 = bienvenida
  const [dir, setDir] = useState(1);
  const [d, setD] = useState<Datos>(vacio);
  const [error, setError] = useState<string | null>(null);
  const [costo, setCosto] = useState<Costo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [recibo, setRecibo] = useState<Detalle | null>(null);
  const quieto = useReducedMotion();

  const reiniciar = () => { setD(vacio()); setPaso(-1); setRecibo(null); setCosto(null); setError(null); };

  // Si nadie toca la pantalla un rato, vuelve al inicio para el siguiente cliente.
  const ultimo = useRef(Date.now());
  useEffect(() => {
    const tocar = () => { ultimo.current = Date.now(); };
    window.addEventListener("pointerdown", tocar); window.addEventListener("keydown", tocar);
    const t = setInterval(() => { if (paso >= 0 && !recibo && Date.now() - ultimo.current > INACTIVIDAD_MS) reiniciar(); }, 5000);
    return () => { window.removeEventListener("pointerdown", tocar); window.removeEventListener("keydown", tocar); clearInterval(t); };
  }, [paso, recibo]);

  // Cotización con la lectura del escáner.
  useEffect(() => {
    const ins = d.paquete.inspeccion;
    if (!d.tipo || !ins?.aprobada) { setCosto(null); return; }
    api<Costo>("/api/cotizar", { method: "POST", body: {
      tipo: d.tipo, sucursal_origen: sucursal.id, pais_destino: d.pais, asegurar: d.asegurar, direccion_destino: d.direccion,
      paquetes: [{ contenido: d.paquete.contenido, peso_kg: ins.peso_kg, alto_cm: ins.alto_cm, ancho_cm: ins.ancho_cm, largo_cm: ins.largo_cm,
        valor_declarado: d.paquete.valor_declarado || "0", fragil: d.paquete.fragil }],
    } }).then(setCosto).catch((e) => setError(e.message));
  }, [d.tipo, d.pais, d.asegurar, d.direccion, d.paquete.inspeccion, d.paquete.valor_declarado, d.paquete.fragil, sucursal.id]);

  function validar(n: number): string | null {
    if (n === 0 && !d.tipo) return "Elija cómo viaja su paquete.";
    if (n === 1 && !d.direccion.trim()) return "Escriba la dirección de entrega.";
    if (n === 1 && d.tipo === "internacional" && !d.pais.trim()) return "Escriba el país de destino.";
    if (n === 2 && !d.acepta) return "Confirme que su paquete no lleva artículos restringidos.";
    if (n === 2 && !d.paquete.inspeccion) return "Pase su paquete por el escáner.";
    if (n === 2 && !listo(d.paquete)) return "El escáner rechazó el paquete. Retire lo indicado y vuelva a escanear.";
    if (n === 2 && d.tipo === "internacional" && !(Number(d.paquete.valor_declarado) > 0)) return "Para enviar al extranjero, escriba el valor del contenido.";
    if (n === 3 && !d.cliente.nombre.trim()) return "Escriba su nombre completo.";
    if (n === 3 && !d.cliente.email.includes("@")) return "Escriba un correo válido: ahí le llegan los avisos.";
    return null;
  }
  const ir = (n: number) => {
    if (n > paso && paso >= 0) { const e = validar(paso); if (e) { setError(e); return; } }
    setError(null); setDir(n > paso ? 1 : -1); setPaso(n);
  };

  async function confirmar() {
    setEnviando(true); setError(null);
    try {
      const r = await api<Detalle>("/api/envios", { method: "POST", body: {
        tipo: d.tipo, sucursal_origen: sucursal.id, direccion_destino: d.direccion, pais_destino: d.pais, asegurar: d.asegurar,
        cliente: d.cliente, escaneos: [{ id: d.paquete.inspeccion?.id, valor_declarado: d.paquete.valor_declarado || "0", fragil: d.paquete.fragil }],
      } });
      setRecibo(r);
    } catch (e) { setError((e as Error).message); }
    finally { setEnviando(false); }
  }

  const slide = quieto ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, x: 36 * dir }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -24 * dir, transition: { duration: 0.15 } } };

  return (
    <div className="flex min-h-dvh flex-col bg-superficie">
      {/* Barra del kiosco */}
      <header className="bg-noche text-white">
        <div className="mx-auto flex h-20 w-full max-w-6xl items-center gap-4 px-6">
          <Marca tamano="lg" lema={`Autoservicio · ${sucursal.ciudad}`} />
          {paso >= 0 && !recibo && (
            <ol className="mx-auto hidden items-center gap-2 md:flex" aria-label="Pasos">
              {PASOS.map((nombre, i) => (
                <li key={nombre} className={cn("flex items-center gap-2 text-sm font-semibold", i === paso ? "text-white" : i < paso ? "text-white/70" : "text-white/40")}>
                  <span className={cn("grid size-7 place-items-center rounded-full text-xs", i < paso ? "bg-ok text-white" : i === paso ? "bg-accent text-accent-foreground" : "bg-white/10")}>
                    {i < paso ? <Check className="size-4" aria-hidden="true" /> : i + 1}
                  </span>{nombre}
                  {i < PASOS.length - 1 && <span className="h-px w-5 bg-white/20" aria-hidden="true" />}
                </li>
              ))}
            </ol>
          )}
          <div className="ml-auto flex items-center gap-2">
            {paso >= 0 && !recibo && (
              <button onClick={reiniciar} className="flex h-12 cursor-pointer items-center gap-2 rounded-xl px-4 font-semibold text-white/80 transition-[background-color,transform] duration-150 ease-out hover:bg-white/10 active:scale-[0.97]">
                <X className="size-5" aria-hidden="true" />Cancelar
              </button>
            )}
            <a href="#/inicio" className="hidden text-xs text-white/40 hover:text-white/70 lg:block">Salir del modo kiosco</a>
          </div>
        </div>
      </header>

      <main id="contenido" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-10">
        <AnimatePresence mode="wait" initial={false}>
          {recibo ? (
            <Recibo key="recibo" r={recibo} onTerminar={reiniciar} />
          ) : paso === -1 ? (
            <Bienvenida key="bienvenida" catalogo={catalogo} onEmpezar={() => ir(0)} />
          ) : (
            <motion.div key={paso} {...slide} transition={{ duration: 0.3, ease: SALIDA }} className="flex flex-1 flex-col">
              {paso === 0 && (
                <Paso titulo="¿Cómo viaja su paquete?">
                  <div className="grid gap-4 md:grid-cols-3">
                    {catalogo.tipos.map((t) => {
                      const on = d.tipo === t.id;
                      return (
                        <button key={t.id} onClick={() => { setD((v) => ({ ...v, tipo: t.id })); setError(null); }} aria-pressed={on}
                          className={cn("cursor-pointer rounded-2xl border-2 bg-card p-5 text-left transition-[border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.98]",
                            on ? "border-primary shadow-[0_0_0_5px_color-mix(in_oklch,var(--primary)_16%,transparent)]" : "border-border")}>
                          <IlustracionTipo tipo={t.id} activo={on} className="h-40" />
                          <strong className="mt-4 block text-2xl capitalize">{t.id}</strong>
                          <span className="mt-1 block text-muted-foreground">{TEXTO_TIPO[t.id]}</span>
                          <span className="num mt-3 block font-semibold text-primary">Desde {lempiras(t.fija)} + {lempiras(t.por_kg)}/kg</span>
                        </button>
                      );
                    })}
                  </div>
                </Paso>
              )}

              {paso === 1 && (
                <Paso titulo="¿A dónde lo enviamos?">
                  <div className="grid max-w-2xl gap-5">
                    {d.tipo === "internacional" && (
                      <Campo etiqueta="País de destino">
                        <Input list="paises-kiosco" value={d.pais} className="h-14 text-lg" placeholder="Estados Unidos" onChange={(e) => setD((v) => ({ ...v, pais: e.target.value }))} />
                        <datalist id="paises-kiosco">{PAISES.map((x) => <option key={x}>{x}</option>)}</datalist>
                      </Campo>
                    )}
                    <Campo etiqueta="Dirección de entrega" ayuda="Incluya la ciudad. Por ejemplo: Barrio La Merced, La Ceiba.">
                      <Input value={d.direccion} className="h-14 text-lg" placeholder="Col. Kennedy, Tegucigalpa" onChange={(e) => setD((v) => ({ ...v, direccion: e.target.value }))} />
                    </Campo>
                  </div>
                </Paso>
              )}

              {paso === 2 && (
                <Paso titulo="Declare y escanee su paquete">
                  <div className="mb-6 rounded-xl border border-alerta/40 bg-alerta-suave/60 p-4">
                    <p className="flex items-center gap-2 font-bold"><AlertTriangle className="size-5 text-alerta" aria-hidden="true" />No puede enviar:</p>
                    <p className="mt-1 text-sm">{catalogo.restringidos.map((a) => a.nombre.toLowerCase()).join(" · ")}. Tampoco paquetes de más de {Number(catalogo.limites.peso_kg)} kg o {Number(catalogo.limites.lado_cm)} cm por lado.</p>
                    <label className="mt-3 flex cursor-pointer items-center gap-3 font-semibold">
                      <Switch checked={d.acepta} onCheckedChange={(v) => { setD((x) => ({ ...x, acepta: v })); setError(null); }} />
                      Mi paquete no lleva ninguno de estos artículos
                    </label>
                  </div>
                  <EstacionEscaner grande p={d.paquete} n={1} onCambio={(parcial) => { setD((v) => ({ ...v, paquete: { ...v.paquete, ...parcial } })); setError(null); }} />
                </Paso>
              )}

              {paso === 3 && (
                <Paso titulo="Sus datos">
                  <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
                    <Campo etiqueta="Nombre completo" className="sm:col-span-2">
                      <Input value={d.cliente.nombre} className="h-14 text-lg" autoComplete="name" onChange={(e) => setD((v) => ({ ...v, cliente: { ...v.cliente, nombre: e.target.value } }))} />
                    </Campo>
                    <Campo etiqueta="Correo" ayuda="Aquí le llegan la guía y cada aviso.">
                      <Input type="email" value={d.cliente.email} className="h-14 text-lg" autoComplete="email" onChange={(e) => setD((v) => ({ ...v, cliente: { ...v.cliente, email: e.target.value } }))} />
                    </Campo>
                    <Campo etiqueta="Teléfono (opcional)">
                      <Input type="tel" value={d.cliente.telefono} className="h-14 text-lg" autoComplete="tel" onChange={(e) => setD((v) => ({ ...v, cliente: { ...v.cliente, telefono: e.target.value } }))} />
                    </Campo>
                  </div>
                </Paso>
              )}

              {paso === 4 && (
                <Paso titulo="Revise y confirme">
                  <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-lg">
                      <dt className="text-muted-foreground">Tipo</dt><dd className="font-semibold capitalize">{d.tipo}</dd>
                      <dt className="text-muted-foreground">Sale de</dt><dd>{sucursal.nombre}</dd>
                      <dt className="text-muted-foreground">Va a</dt><dd>{d.direccion}{d.tipo === "internacional" && `, ${d.pais}`}</dd>
                      <dt className="text-muted-foreground">Contenido</dt><dd>{d.paquete.contenido}{d.paquete.fragil && " · frágil"}</dd>
                      <dt className="text-muted-foreground">Escáner</dt><dd className="num">{d.paquete.inspeccion?.peso_kg} kg · {Number(d.paquete.inspeccion?.alto_cm)} × {Number(d.paquete.inspeccion?.ancho_cm)} × {Number(d.paquete.inspeccion?.largo_cm)} cm</dd>
                      <dt className="text-muted-foreground">Envía</dt><dd>{d.cliente.nombre} · {d.cliente.email}</dd>
                    </dl>
                    <div className="rounded-2xl border bg-card p-6">
                      <label className="flex cursor-pointer items-center justify-between gap-3 border-b pb-4 font-semibold">
                        <span className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" aria-hidden="true" />Asegurar por el valor declarado</span>
                        <Switch checked={d.asegurar} onCheckedChange={(v) => setD((x) => ({ ...x, asegurar: v }))} />
                      </label>
                      <ul className="mt-4 grid gap-2 text-sm">
                        {costo?.desglose.map((x) => <li key={x.concepto} className="flex justify-between gap-3"><span className="text-muted-foreground">{x.concepto}</span><span className="num font-semibold">{lempiras(x.monto)}</span></li>)}
                      </ul>
                      <div className="mt-4 flex items-baseline justify-between border-t pt-4">
                        <span className="text-lg font-semibold">Total</span>
                        <Contador valor={Number(costo?.total ?? 0)} formato={lempiras} className="text-4xl font-extrabold tracking-tight" />
                      </div>
                    </div>
                  </div>
                </Paso>
              )}

              {/* Navegación */}
              <div className="mt-auto pt-10">
                <AnimatePresence>
                  {error && (
                    <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="mb-4 rounded-xl bg-destructive/10 px-4 py-3 text-lg font-semibold text-destructive">{error}</motion.p>
                  )}
                </AnimatePresence>
                <div className="flex justify-between gap-4">
                  <Button variant="outline" size="lg" className="h-16 px-8 text-lg" onClick={() => ir(paso - 1)}><ArrowLeft aria-hidden="true" />Atrás</Button>
                  {paso < PASOS.length - 1
                    ? <Button size="lg" className="h-16 px-10 text-lg" onClick={() => ir(paso + 1)}>Continuar<ArrowRight aria-hidden="true" /></Button>
                    : <Button variant="accent" size="lg" className="h-16 px-10 text-lg" disabled={enviando || !costo} onClick={confirmar}>{enviando ? "Registrando…" : "Confirmar envío"}</Button>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function Paso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h1 className="mb-8 text-4xl font-extrabold tracking-[-0.025em]">{titulo}</h1>
      {children}
    </section>
  );
}

function Bienvenida({ catalogo, onEmpezar }: { catalogo: Catalogo; onEmpezar: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.4, ease: SALIDA }}
      className="grid flex-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div>
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">Autoservicio</p>
        <h1 className="mt-4 text-5xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-6xl">Envíe su paquete usted mismo</h1>
        <p className="mt-5 max-w-lg text-xl text-muted-foreground">Unos minutos, sin hacer fila. Al final recibe su número de guía para rastrearlo.</p>
        <button onClick={onEmpezar}
          className="mt-10 flex h-20 cursor-pointer items-center gap-3 rounded-2xl bg-primary px-12 text-2xl font-bold text-primary-foreground shadow-[0_20px_40px_-20px_var(--primary)] transition-[background-color,transform] duration-150 ease-out hover:bg-primary/90 active:scale-[0.97]">
          Empezar<ArrowRight className="size-7" aria-hidden="true" />
        </button>
      </div>
      <div className="grid gap-8">
      <div className="relative aspect-[16/10] overflow-hidden rounded-3xl shadow-[0_30px_60px_-30px_oklch(0.25_0.05_245/0.55)]">
        <Foto nombre="autoservicio" prioridad sizes="(min-width: 1024px) 45vw, 100vw" />
      </div>
      <ol className="grid gap-5">
        {[
          ["Elija el tipo y el destino", `Nacional, express o internacional, desde ${lempiras(catalogo.tipos[0]?.fija ?? "0")}.`],
          ["Declare y escanee", "Coloque el paquete en la banda: lo pesamos, medimos y revisamos con rayos X."],
          ["Confirme y pague", "Imprima su etiqueta, péguela en el paquete y pague en caja."],
        ].map(([t, x], i) => (
          <li key={t} className="flex gap-5 border-t-2 border-foreground/80 pt-5">
            <span className="num text-lg font-bold text-primary">{String(i + 1).padStart(2, "0")}</span>
            <span><strong className="block text-xl">{t}</strong><span className="text-muted-foreground">{x}</span></span>
          </li>
        ))}
      </ol>
      </div>
    </motion.div>
  );
}

function Recibo({ r, onTerminar }: { r: Detalle; onTerminar: () => void }) {
  const [quedan, setQuedan] = useState(CIERRE_RECIBO_S);
  const terminar = useRef(onTerminar);
  terminar.current = onTerminar;
  useEffect(() => {
    const t = setInterval(() => setQuedan((q) => Math.max(0, q - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (quedan === 0) terminar.current(); }, [quedan]);
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: SALIDA }}
      className="grid flex-1 items-center gap-12 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div>
        <span className="grid size-16 place-items-center rounded-full bg-ok text-white"><Check className="size-9" aria-hidden="true" /></span>
        <h1 className="mt-6 text-5xl font-extrabold tracking-[-0.03em]">¡Listo, {r.cliente.nombre.split(" ")[0]}!</h1>
        <p className="mt-4 max-w-lg text-xl text-muted-foreground">Pegue la etiqueta en su paquete y déjelo en la banda de salida. Pague <b className="text-foreground">{lempiras(r.costo.total)}</b> en caja.</p>
        <p className="mt-2 text-muted-foreground">Le enviamos la guía por correo. Con este número puede rastrearlo en la sección «Rastrear» de nuestra página.</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Button size="lg" className="h-16 px-8 text-lg" onClick={() => window.print()}><Printer aria-hidden="true" />Imprimir etiqueta</Button>
          <Button variant="outline" size="lg" className="h-16 px-8 text-lg" onClick={onTerminar}>Terminar</Button>
        </div>
        <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">La pantalla vuelve al inicio en {quedan} s.</p>
      </div>
      {/* Etiqueta */}
      <div className="rounded-2xl border-2 border-dashed border-foreground/30 bg-card p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <Marca tamano="sm" />
          <span className="rounded bg-foreground px-2 py-0.5 text-xs font-bold tracking-wide text-background uppercase">{r.tipo}</span>
        </div>
        <CodigoBarras texto={r.guia} />
        <p className="guia mt-2 text-center text-3xl">{r.guia}</p>
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t pt-4 text-sm">
          <dt className="text-muted-foreground">De</dt><dd>{r.sucursal_origen}</dd>
          <dt className="text-muted-foreground">Para</dt><dd>{r.destino}{r.tipo === "internacional" && `, ${r.pais_destino}`}</dd>
          <dt className="text-muted-foreground">Peso</dt><dd className="num">{r.paquetes[0]?.peso_facturable_kg} kg facturables</dd>
          <dt className="text-muted-foreground">Total</dt><dd className="num font-bold">{lempiras(r.costo.total)}</dd>
        </dl>
      </div>
    </motion.div>
  );
}

/** Código de barras decorativo, siempre igual para la misma guía. */
function CodigoBarras({ texto }: { texto: string }) {
  const barras: { x: number; w: number }[] = [];
  let x = 0;
  for (const c of texto + texto) {
    const n = c.charCodeAt(0);
    for (let b = 0; b < 3; b++) { const w = 1 + ((n >> b) & 1) * 2; barras.push({ x, w }); x += w + 1 + ((n >> (b + 2)) & 1); }
  }
  return (
    <svg viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" className="mt-6 h-20 w-full" aria-hidden="true">
      {barras.map((b, i) => <rect key={i} x={b.x} width={b.w} height="40" className="fill-foreground" />)}
    </svg>
  );
}
