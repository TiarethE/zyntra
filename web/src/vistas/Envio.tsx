import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Ban, Play } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useEventos } from "@/lib/envivo";
import { CLASE_ESTADO, lempiras, VERBO } from "@/lib/formato";
import type { Detalle, Estado } from "@/lib/tipos";
import { escalonado, Explica, festejar, Patron, subir } from "@/components/Comun";
import { CabeceraEnvio, LineaTiempo, MaquinaEstados, Mensajes, Progreso } from "@/components/EnvioPartes";
import { Vacio, Vehiculo } from "@/components/Ilustraciones";
import { MapaRuta } from "@/components/Mapa";
import { ResultadoEscaneo } from "@/components/Escaner";
import { Confirmar } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Detalle de un envío que se recarga solo con cada evento en vivo.
 *  El personal usa /api/envios (completo); el cliente, /api/rastreo (sin datos de contacto). */
export function useDetalle(guia: string | undefined, publico = false) {
  const [d, setD] = useState<Detalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(() => {
    if (!guia) return;
    api<Detalle>(`/api/${publico ? "rastreo" : "envios"}/${encodeURIComponent(guia)}`).then((x) => { setD(x); setError(null); }).catch((e) => setError(e.message));
  }, [guia, publico]);
  useEffect(() => { setD(null); setError(null); cargar(); }, [cargar]);
  useEventos((ev) => {
    if (ev.guia !== d?.guia) return;
    cargar();
    toast(`${ev.guia}: ${ev.nuevo}`, { description: ev.descripcion });
    if (ev.nuevo === "Entregado") setTimeout(festejar, 1300); // cuando el vehículo llega
  });
  return { d, error };
}

export function Envio({ guia }: { guia?: string }) {
  const { d, error } = useDetalle(guia);
  const [ocupado, setOcupado] = useState(false);

  async function mover(destino: Estado) {
    if (!d) return;
    setOcupado(true);
    try { await api(`/api/envios/${d.guia}/estado`, { method: "POST", body: { destino } }); }
    catch (e) { toast.error("Cambio rechazado", { description: (e as Error).message }); }
    finally { setOcupado(false); }
    // La pantalla se actualiza cuando llega el evento por WebSocket.
  }
  async function simular() {
    if (!d) return;
    try { await api(`/api/envios/${d.guia}/simular`, { method: "POST" }); toast("Simulación iniciada", { description: "El envío avanzará solo cada 2.5 segundos." }); }
    catch (e) { toast.error("No se pudo simular", { description: (e as Error).message }); }
  }

  if (error) return <Card><Vacio texto={error} /><div className="pb-6 text-center"><Button asChild variant="outline"><a href="#/admin">Volver al panel</a></Button></div></Card>;
  if (!d) return <div className="grid grid-cols-1 gap-6"><Skeleton className="h-96" /><Skeleton className="h-64" /></div>;

  const normales = d.siguientes.filter((e) => e !== "Cancelado");
  return (
    <motion.div variants={escalonado} initial="oculto" animate="visible" className="grid grid-cols-1 gap-6">
      <motion.div variants={subir}><a href="#/admin" className="inline-flex h-10 items-center gap-1.5 font-semibold text-primary"><ArrowLeft className="size-4" />Panel</a></motion.div>
      <motion.div variants={subir}>
        <Card>
          <CabeceraEnvio d={d} />
          <div className="px-5 py-4"><div className="overflow-hidden rounded-xl border"><MapaRuta envio={d} /></div></div>
          <Progreso d={d} />
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid grid-cols-1 min-w-0 gap-6">
          <motion.div variants={subir}>
            <Card>
              <CardHeader><CardTitle>Mover el envío</CardTitle><Patron nombre="State" /></CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-xl border bg-muted/30 p-2"><MaquinaEstados d={d} onMover={mover} ocupado={ocupado} /></div>
                {d.siguientes.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {normales.map((e) => <Button key={e} onClick={() => mover(e)} disabled={ocupado}>{VERBO[e] ?? e}</Button>)}
                    <Button variant="outline" onClick={simular} disabled={d.simulando}>
                      {d.simulando ? <>Simulando recorrido…</> : <><Play aria-hidden="true" /><Vehiculo tipo={d.tipo} className="h-4 w-6" />Simular recorrido</>}
                    </Button>
                    {d.siguientes.includes("Cancelado") && (
                      <Confirmar titulo={`¿Cancelar el envío ${d.guia}?`} descripcion="Cancelado es un estado final: el envío ya no se podrá mover." accion="Cancelar envío" onConfirmar={() => mover("Cancelado")}>
                        <Button variant="dangerOutline" disabled={ocupado}><Ban aria-hidden="true" />Cancelar envío</Button>
                      </Confirmar>
                    )}
                  </div>
                ) : <p className="mt-4 text-muted-foreground">El envío está «{d.estado}». Es un estado final: ya no se puede mover.</p>}
                <p className="mt-3 text-sm text-muted-foreground">También puede presionar en el diagrama el estado resaltado en naranja.</p>
                <Explica>Solo se pueden presionar los destinos que el estado actual (<code>{CLASE_ESTADO[d.estado]}</code>) permite. «Retenido en aduana» solo existe para internacionales: la regla vive en la clase <code>EnTransito</code>.</Explica>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={subir}>
            <Card><CardHeader><CardTitle>Historial de rastreo</CardTitle></CardHeader><CardContent><LineaTiempo d={d} /></CardContent></Card>
          </motion.div>
          <motion.div variants={subir}>
            <Card>
              <CardHeader><CardTitle>Paquetes</CardTitle>
                {d.escaneos.length > 0 && <span className="flex flex-wrap gap-1.5">{d.escaneos.map((x) => <ResultadoEscaneo key={x.id} ins={x} />)}</span>}
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-left text-xs tracking-wide text-muted-foreground uppercase">
                    <th className="py-2 pr-3 font-semibold">Contenido</th><th className="hidden py-2 pr-3 font-semibold sm:table-cell">Medidas</th>
                    <th className="py-2 pr-3 font-semibold">Peso</th><th className="py-2 pr-3 font-semibold">Facturable</th><th className="py-2 text-right font-semibold">Valor</th></tr></thead>
                  <tbody>{d.paquetes.map((p, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-2.5 pr-3">{p.contenido}{p.fragil && <span className="ml-2 rounded-full bg-alerta-suave px-2 py-0.5 text-xs font-semibold text-alerta">Frágil</span>}</td>
                      <td className="hidden py-2.5 pr-3 text-muted-foreground sm:table-cell">{p.medidas}</td>
                      <td className="num py-2.5 pr-3">{p.peso_kg} kg</td><td className="num py-2.5 pr-3">{p.peso_facturable_kg} kg</td>
                      <td className="num py-2.5 text-right">{lempiras(p.valor_declarado)}</td>
                    </tr>))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </motion.div>
        </div>
        <div className="grid grid-cols-1 gap-6">
          <motion.div variants={subir}>
            <Card>
              <CardHeader><CardTitle>Costo</CardTitle><Patron nombre="Decorator" /></CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-1.5">{d.costo.desglose.map((x, i) => (
                  <li key={x.concepto} className={i === 0 ? "flex justify-between rounded-md bg-muted px-3 py-2 text-sm" : "flex justify-between rounded-md border-l-4 border-accent bg-accent/10 px-3 py-2 text-sm"} style={{ marginLeft: i * 6 }}>
                    <span>{x.concepto}</span><span className="num font-semibold">{lempiras(x.monto)}</span></li>))}
                </ul>
                <div className="mt-4 flex items-baseline justify-between border-t pt-4"><span className="font-semibold">Total</span><strong className="num text-2xl">{lempiras(d.costo.total)}</strong></div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={subir}>
            <Card>
              <CardHeader><CardTitle>Cliente</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Registro</dt>
                  <dd>{d.canal === "autoservicio" ? "Autoservicio en sucursal" : `Mostrador · ${d.atendido_por ?? "personal"}`}</dd>
                  <dt className="text-muted-foreground">Nombre</dt><dd>{d.cliente.nombre}</dd>
                  <dt className="text-muted-foreground">Correo</dt><dd className="break-all">{d.cliente.email}</dd>
                  <dt className="text-muted-foreground">Teléfono</dt><dd>{d.cliente.telefono || "—"}</dd>
                  <dt className="text-muted-foreground">Seguro</dt><dd>{d.asegurado ? d.poliza : "No"}</dd>
                </dl>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={subir}>
            <Card>
              <CardHeader><CardTitle>Correos al cliente</CardTitle><Patron nombre="Observer" /></CardHeader>
              <CardContent>
                <Mensajes d={d} />
                <Explica><code>NotificadorCliente</code> está suscrito al bus: recibe cada cambio y redacta el correo. El envío no sabe que existe.</Explica>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
