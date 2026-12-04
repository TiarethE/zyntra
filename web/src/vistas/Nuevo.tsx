import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useSesion } from "@/lib/sesion";
import { EstacionEscaner, listo, paqueteEscaneoVacio, type PaqueteEscaneo } from "@/components/Escaner";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { lempiras, TEXTO_TIPO } from "@/lib/formato";
import type { Catalogo, Costo, Detalle, TipoEnvio } from "@/lib/tipos";
import { ir } from "@/lib/ruta";
import { cn } from "@/lib/utils";
import { Contador, Encabezado, Explica, Patron } from "@/components/Comun";
import { IlustracionTipo } from "@/components/Ilustraciones";
import { MapaRed } from "@/components/Mapa";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Campo, Input, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

type Paquete = PaqueteEscaneo;
interface Formulario {
  tipo: TipoEnvio; sucursal_origen: string; direccion_destino: string; pais_destino: string; asegurar: boolean;
  cliente: { nombre: string; email: string; telefono: string }; paquetes: Paquete[];
}

const paqueteVacio = paqueteEscaneoVacio;
const nuevoFormulario = (): Formulario => ({
  tipo: "nacional", sucursal_origen: "", direccion_destino: "", pais_destino: "", asegurar: false,
  cliente: { nombre: "", email: "", telefono: "" }, paquetes: [paqueteVacio()],
});
const completo = listo;
/** Para cotizar se usa lo que midió el escáner, no lo que se escribe. */
const paraCotizar = (p: Paquete) => ({
  contenido: p.contenido || "Sin describir", peso_kg: p.inspeccion!.peso_kg, alto_cm: p.inspeccion!.alto_cm,
  ancho_cm: p.inspeccion!.ancho_cm, largo_cm: p.inspeccion!.largo_cm, valor_declarado: p.valor_declarado || "0", fragil: p.fragil,
});

// El borrador sobrevive si el usuario va a otra pantalla y vuelve.
let borrador: Formulario | null = null;
let pasoGuardado = 0;

/** Abre la recepción con un tipo ya elegido (lo usan el menú «Nuevo envío» y la paleta). */
export function prepararNuevo(tipo: TipoEnvio) {
  borrador = { ...(borrador ?? nuevoFormulario()), tipo };
  pasoGuardado = 0;
  ir("#/admin/recepcion");
  window.dispatchEvent(new CustomEvent("zyntra:nuevo", { detail: tipo })); // por si ya estaba en el formulario
}

const PASOS = ["Tipo", "Ruta", "Escaneo", "Cliente"] as const;
const PAISES = ["Estados Unidos", "México", "Guatemala", "El Salvador", "Nicaragua", "Costa Rica", "España", "Canadá"];

export function Nuevo({ catalogo }: { catalogo: Catalogo }) {
  const { perfil } = useSesion();
  const [f, setF] = useState<Formulario>(() => {
    const b = borrador ?? nuevoFormulario();
    return b.sucursal_origen ? b : { ...b, sucursal_origen: String(perfil?.sucursal.id ?? catalogo.sucursales[0]?.id ?? 1) };
  });
  const [paso, setPaso] = useState(pasoGuardado);
  const [dir, setDir] = useState(1);
  const [costo, setCosto] = useState<Costo | null>(null);
  const [errorCot, setErrorCot] = useState<string | null>(null);
  const [errorPaso, setErrorPaso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const quieto = useReducedMotion();
  const capasPrevias = useRef(new Set<string>());

  useEffect(() => { borrador = f; }, [f]);
  useEffect(() => { pasoGuardado = paso; }, [paso]);
  useEffect(() => {
    const elegir = (e: Event) => { setF((v) => ({ ...v, tipo: (e as CustomEvent<TipoEnvio>).detail })); setPaso(0); };
    window.addEventListener("zyntra:nuevo", elegir);
    return () => window.removeEventListener("zyntra:nuevo", elegir);
  }, []);
  const cambiar = (parcial: Partial<Formulario>) => { setF((v) => ({ ...v, ...parcial })); setErrorPaso(null); };
  const cambiarPaq = (i: number, parcial: Partial<Paquete>) =>
    setF((v) => ({ ...v, paquetes: v.paquetes.map((p, j) => (j === i ? { ...p, ...parcial } : p)) }));

  // Cotización en vivo (Factory Method + Decorator del lado del servidor).
  const firmaCosto = JSON.stringify({ ...f, cliente: null, paquetes: f.paquetes.map((p) => [p.inspeccion?.id, p.valor_declarado, p.fragil]) });
  useEffect(() => {
    if (!f.paquetes.some(completo)) { setCosto(null); setErrorCot(null); return; }
    const t = setTimeout(() => {
      api<Costo>("/api/cotizar", { method: "POST", body: { ...f, paquetes: f.paquetes.filter(completo).map(paraCotizar) } })
        .then((c) => { setCosto(c); setErrorCot(null); })
        .catch((e) => setErrorCot(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [firmaCosto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recuerda qué capas había, para resaltar la que se acaba de agregar.
  useEffect(() => {
    if (costo) capasPrevias.current = new Set(costo.desglose.map((x) => x.concepto.split(" (")[0]));
  }, [costo]);

  const sucursal = catalogo.sucursales.find((s) => String(s.id) === f.sucursal_origen);
  const envioMapa = useMemo(() => ({
    guia: "cotizacion", tipo: f.tipo, estado: "En tránsito" as const, origen: sucursal?.ciudad ?? "Tegucigalpa",
    destino: f.direccion_destino, pais_destino: f.pais_destino || "Estados Unidos",
  }), [f.tipo, sucursal, f.direccion_destino, f.pais_destino]);

  function validar(n: number): string | null {
    if (n === 1 && !f.direccion_destino.trim()) return "Escriba la dirección de destino.";
    if (n === 1 && f.tipo === "internacional" && !f.pais_destino.trim()) return "Escriba el país de destino.";
    if (n === 2) {
      const i = f.paquetes.findIndex((p) => !completo(p));
      if (i >= 0) return f.paquetes[i].inspeccion
        ? `Paquete ${i + 1}: el escáner lo rechazó. No puede ingresar a bodega.`
        : `Paquete ${i + 1}: falta pasarlo por el escáner.`;
      if (errorCot) return errorCot;
    }
    return null;
  }
  const irA = (n: number) => {
    if (n > paso) {
      for (let k = paso; k < n; k++) { const e = validar(k); if (e) { setErrorPaso(e); setPaso(k); return; } }
    }
    setErrorPaso(null); setDir(n > paso ? 1 : -1); setPaso(n);
  };

  async function registrar() {
    setEnviando(true); setErrorPaso(null);
    try {
      const { paquetes, ...resto } = f;
      const envio = await api<Detalle>("/api/envios", { method: "POST", body: {
        ...resto, escaneos: paquetes.map((p) => ({ id: p.inspeccion?.id, valor_declarado: p.valor_declarado || "0", fragil: p.fragil })),
      } });
      borrador = null; pasoGuardado = 0;
      toast.success("Envío registrado", { description: `Guía ${envio.guia} · ${lempiras(envio.costo.total)}` });
      ir(`#/admin/envio/${envio.guia}`);
    } catch (e) {
      setErrorPaso((e as Error).message);
    } finally { setEnviando(false); }
  }

  const slide = quieto ? {} : { initial: { opacity: 0, x: 40 * dir }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -40 * dir } };

  return (
    <div>
      <Encabezado titulo="Recepción en mostrador" descripcion={`Atiende ${perfil?.nombre ?? "el personal"}. Cada paquete pasa por el escáner de peso, medidas y rayos X antes de registrarse.`} />

      {/* Indicador de pasos */}
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Pasos">
        {PASOS.map((nombre, i) => (
          <li key={nombre}>
            <button onClick={() => irA(i)} aria-current={i === paso ? "step" : undefined}
              className="group flex w-full cursor-pointer flex-col gap-2 text-left">
              <span className="relative h-1.5 overflow-hidden rounded-full bg-muted">
                <motion.span className="absolute inset-y-0 left-0 rounded-full bg-primary" initial={false}
                  animate={{ width: i < paso ? "100%" : i === paso ? "50%" : "0%" }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} />
              </span>
              <span className={cn("flex items-center gap-1.5 text-sm font-semibold", i <= paso ? "text-foreground" : "text-muted-foreground")}>
                {i < paso ? <Check className="size-4 text-ok" aria-hidden="true" /> : <span className="num">{i + 1}.</span>}{nombre}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="overflow-hidden">
          <form noValidate onSubmit={(e) => { e.preventDefault(); if (paso < 3) irA(paso + 1); else registrar(); }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={paso} {...slide} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} className="p-5 sm:p-6">
                {paso === 0 && (
                  <fieldset>
                    <legend className="mb-4 flex items-center gap-3 text-xl font-bold">¿Cómo viaja? <Patron nombre="Factory Method" /></legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {catalogo.tipos.map((t) => {
                        const on = f.tipo === t.id;
                        return (
                          <label key={t.id} className={cn("relative cursor-pointer rounded-xl border-2 bg-card p-3 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                            on ? "border-primary shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_18%,transparent)]" : "border-border")}>
                            <input type="radio" name="tipo" value={t.id} checked={on} onChange={() => cambiar({ tipo: t.id })} className="sr-only" />
                            <IlustracionTipo tipo={t.id} activo={on} />
                            <strong className="mt-3 block text-lg capitalize">{t.id}</strong>
                            <span className="mt-1 block text-sm text-muted-foreground">{TEXTO_TIPO[t.id]}</span>
                            <span className="num mt-2 block text-sm font-semibold text-primary">{lempiras(t.fija)} + {lempiras(t.por_kg)}/kg</span>
                            {on && <motion.span layoutId="tipo-check" className="absolute top-5 right-5 grid grid-cols-1 size-7 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" /></motion.span>}
                          </label>
                        );
                      })}
                    </div>
                    <Explica>Cada tipo tiene su propio <b>creador</b> (<code>EnvioNacionalCreator</code>, <code>EnvioExpressCreator</code>, <code>EnvioInternacionalCreator</code>) que valida sus reglas antes de crear el envío.</Explica>
                  </fieldset>
                )}

                {paso === 1 && (
                  <fieldset className="grid grid-cols-1 gap-4">
                    <legend className="mb-4 text-xl font-bold">¿De dónde a dónde?</legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Campo etiqueta="Sucursal de origen">
                        <Select value={f.sucursal_origen} onChange={(e) => cambiar({ sucursal_origen: e.target.value })}>
                          {catalogo.sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                        </Select>
                      </Campo>
                      {f.tipo === "internacional" && (
                        <Campo etiqueta="País de destino">
                          <Input list="paises" value={f.pais_destino} placeholder="Estados Unidos" autoComplete="country-name" onChange={(e) => cambiar({ pais_destino: e.target.value })} />
                          <datalist id="paises">{PAISES.map((p) => <option key={p}>{p}</option>)}</datalist>
                        </Campo>
                      )}
                    </div>
                    <Campo etiqueta="Dirección de destino" ayuda="Si menciona la ciudad (p. ej. «La Ceiba») el mapa dibuja la ruta.">
                      <Input value={f.direccion_destino} placeholder="Col. Kennedy, Tegucigalpa" autoComplete="street-address" onChange={(e) => cambiar({ direccion_destino: e.target.value })} />
                    </Campo>
                    <div className="overflow-hidden rounded-lg border xl:hidden"><MapaRed envios={[envioMapa]} /></div>
                  </fieldset>
                )}

                {paso === 2 && (
                  <fieldset>
                    <legend className="mb-1 text-xl font-bold">Escaneo de ingreso</legend>
                    <p className="mb-4 text-sm text-muted-foreground">Se cobra con el peso y las medidas del escáner: el mayor entre el peso real y el volumétrico (alto × ancho × largo ÷ 5000).</p>
                    <AnimatePresence initial={false}>
                      {f.paquetes.map((p, i) => (
                        <motion.div key={i} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                          <div className="mb-3 rounded-xl border bg-muted/30 p-4">
                            <div className="mb-3 flex items-center justify-between">
                              <strong>Paquete {i + 1}</strong>
                              {f.paquetes.length > 1 && (
                                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" aria-label={`Quitar paquete ${i + 1}`}
                                  onClick={() => setF((v) => ({ ...v, paquetes: v.paquetes.filter((_, j) => j !== i) }))}><Trash2 aria-hidden="true" />Quitar</Button>
                              )}
                            </div>
                            <EstacionEscaner p={p} n={i + 1} onCambio={(parcial) => { cambiarPaq(i, parcial); setErrorPaso(null); }} />
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    <Button type="button" variant="outline" size="sm" onClick={() => setF((v) => ({ ...v, paquetes: [...v.paquetes, paqueteVacio()] }))}>
                      <Plus aria-hidden="true" />Agregar paquete
                    </Button>
                    <div className="mt-6 rounded-xl border p-4">
                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <span className="flex items-center gap-3">
                          <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
                          <span><strong className="block">Asegurar el envío</strong><span className="text-sm text-muted-foreground">Cubre el valor declarado de cada paquete.</span></span>
                        </span>
                        <Switch checked={f.asegurar} aria-label="Asegurar el envío" onCheckedChange={(v) => cambiar({ asegurar: v })} />
                      </label>
                      <div className="mt-2"><Patron nombre="Decorator" /></div>
                      <Explica>El costo base es una pieza; el <b>seguro</b> y el <b>manejo frágil</b> son capas (<code>SeguroDecorator</code>, <code>ManejoFragilDecorator</code>) que se agregan solo si hacen falta. Mírelas apilarse en la cotización.</Explica>
                    </div>
                  </fieldset>
                )}

                {paso === 3 && (
                  <fieldset className="grid grid-cols-1 gap-4">
                    <legend className="mb-4 text-xl font-bold">¿Quién envía?</legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Campo etiqueta="Nombre completo" className="sm:col-span-2"><Input value={f.cliente.nombre} placeholder="Ana López" autoComplete="name" onChange={(e) => cambiar({ cliente: { ...f.cliente, nombre: e.target.value } })} /></Campo>
                      <Campo etiqueta="Correo" ayuda="Aquí le llegan los avisos de cada cambio."><Input type="email" value={f.cliente.email} placeholder="ana@correo.hn" autoComplete="email" onChange={(e) => cambiar({ cliente: { ...f.cliente, email: e.target.value } })} /></Campo>
                      <Campo etiqueta="Teléfono"><Input type="tel" value={f.cliente.telefono} placeholder="9999-0000" autoComplete="tel" onChange={(e) => cambiar({ cliente: { ...f.cliente, telefono: e.target.value } })} /></Campo>
                    </div>
                  </fieldset>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="border-t px-5 py-4 sm:px-6">
              <AnimatePresence>
                {errorPaso && (
                  <motion.p role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{errorPaso}</motion.p>
                )}
              </AnimatePresence>
              <div className="flex justify-between gap-3">
                <Button type="button" variant="outline" onClick={() => irA(paso - 1)} disabled={paso === 0}><ArrowLeft aria-hidden="true" />Atrás</Button>
                {paso < 3
                  ? <Button type="submit">Siguiente<ArrowRight aria-hidden="true" /></Button>
                  : <Button type="submit" variant="accent" disabled={enviando}>{enviando ? "Registrando…" : "Registrar envío"}</Button>}
              </div>
            </div>
          </form>
        </Card>

        {/* Cotización */}
        <Card className="xl:sticky xl:top-6">
          <CardHeader><CardTitle>Cotización</CardTitle><span className="text-sm text-muted-foreground">{catalogo.moneda}</span></CardHeader>
          <CardContent>
            <div className="mb-4 hidden overflow-hidden rounded-lg border xl:block"><MapaRed envios={[envioMapa]} /></div>
            {errorCot ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorCot}</p>
              : costo ? (
                <ul className="flex flex-col gap-1.5">
                  <AnimatePresence initial={false}>
                    {costo.desglose.map((d, i) => {
                      const clave = d.concepto.split(" (")[0];
                      const nueva = capasPrevias.current.size > 0 && !capasPrevias.current.has(clave);
                      return (
                        <motion.li key={clave} layout
                          initial={{ opacity: 0, y: -18, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 30 }}
                          transition={{ type: "spring", stiffness: 380, damping: 26 }}
                          className={cn("flex justify-between gap-3 rounded-md px-3 py-2 text-sm",
                            i === 0 ? "bg-muted" : "border-l-4 border-accent bg-accent/10", nueva && "ring-2 ring-accent/50")}
                          style={{ marginLeft: i * 6 }}>
                          <span>{d.concepto}</span><span className="num font-semibold">{lempiras(d.monto)}</span>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                  <li className="mt-1 text-sm text-muted-foreground">Peso facturable: {costo.peso_facturable_kg} kg</li>
                </ul>
              ) : <p className="text-sm text-muted-foreground">El costo aparece cuando el escáner aprueba el primer paquete.</p>}
            <div className="mt-4 flex items-baseline justify-between border-t pt-4">
              <span className="font-semibold">Total</span>
              {errorCot ? <span className="text-3xl font-extrabold text-muted-foreground">—</span>
                : <Contador valor={Number(costo?.total ?? 0)} formato={lempiras} className="text-3xl font-extrabold tracking-tight" />}
            </div>
            <Explica>Las tarifas vienen de <code>tarifas.json</code>. Cambiar un precio es editar ese archivo.</Explica>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
