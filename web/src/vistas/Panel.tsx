import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  ArrowRight, Building2, Copy, Eye, Locate, MapPin, MoreHorizontal, PackageCheck, Play, ScanLine, Truck, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useEnVivo, useEventos, useReloj } from "@/lib/envivo";
import { esFinal, fecha, haceCuanto, hora, lempiras } from "@/lib/formato";
import type { Estado, Resumen, TipoEnvio } from "@/lib/tipos";
import { ir } from "@/lib/ruta";
import { cn } from "@/lib/utils";
import { useSesion } from "@/lib/sesion";
import { Button } from "@/components/ui/button";
import { Contador, Explica, Insignia, Patron } from "@/components/Comun";
import { Revelar, itemRevelar } from "@/components/Revelar";
import { Vacio, Vehiculo } from "@/components/Ilustraciones";
import { RedLogistica } from "@/components/Mapa";
import { Menu, MenuAtajo, MenuContent, MenuEtiqueta, MenuItem, MenuSeparador, MenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

const FILTROS: ("Todos" | Estado)[] = ["Todos", "Registrado", "En tránsito", "Retenido en aduana", "En reparto", "Entregado"];

export function Panel() {
  const { perfil } = useSesion();
  const [envios, setEnvios] = useState<Resumen[] | null>(null);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>("Todos");
  const [resaltado, setResaltado] = useState<string | null>(null);
  const [destello, setDestello] = useState<string | null>(null);
  const [enfocar, setEnfocar] = useState<{ guia: string; vez: number } | null>(null);
  const [tipoMapa, setTipoMapa] = useState<TipoEnvio | "todos">("todos");
  const [cargado, setCargado] = useState<number | null>(null);
  const { feed } = useEnVivo();
  const ahora = useReloj(15000);
  const mapa = useRef<HTMLDivElement>(null);

  const cargar = useCallback(() => api<Resumen[]>("/api/envios")
    .then((x) => { setEnvios(x); setCargado(Date.now()); })
    .catch(() => setEnvios((e) => e ?? [])), []);
  useEffect(() => { cargar(); const t = setInterval(cargar, 10000); return () => clearInterval(t); }, [cargar]);
  useEventos((ev) => { cargar(); setDestello(ev.guia); setTimeout(() => setDestello(null), 1600); });

  const e = envios ?? [];
  const activos = e.filter((x) => !esFinal(x.estado));
  const ingresos = e.filter((x) => x.estado !== "Cancelado").reduce((s, x) => s + Number(x.total), 0);
  const visibles = e.filter((x) => filtro === "Todos" || x.estado === filtro);
  const kpis = [
    { etq: "En camino", valor: activos.length, sub: `de ${e.length} envíos registrados`, icono: Truck, tono: "bg-cielo-suave text-cielo" },
    { etq: "Retenidos en aduana", valor: e.filter((x) => x.estado === "Retenido en aduana").length, sub: "solo internacionales", icono: Building2, tono: "bg-naranja-suave text-naranja" },
    { etq: "Entregados", valor: e.filter((x) => x.estado === "Entregado").length, sub: "con rastreo completo", icono: PackageCheck, tono: "bg-ok-suave text-ok" },
    { etq: "Ingresos", valor: ingresos, sub: "lempiras, sin cancelados", icono: Wallet, tono: "bg-violeta-suave text-violeta", formato: lempiras },
  ];


  const fechaHoy = new Date().toLocaleDateString("es-HN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div>
      {/* Encabezado del panel */}
      <section className="mx-auto flex w-full max-w-[1320px] flex-wrap items-end justify-between gap-4 px-4 pt-8 pb-8 sm:px-6 lg:px-8 lg:pt-10">
        <div>
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">Panel de operaciones</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.025em] sm:text-4xl">Hola, {perfil?.nombre.split(" ")[0] ?? "equipo"}</h1>
          <p className="mt-1 text-muted-foreground first-letter:uppercase">{fechaHoy} · {perfil?.sucursal.nombre}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><a href="#/rastrear"><MapPin aria-hidden="true" />Vista del cliente</a></Button>
          <Button asChild><a href="#/admin/recepcion"><ScanLine aria-hidden="true" />Recibir paquete</a></Button>
        </div>
      </section>

      {/* Cifras del día */}
      <section aria-label="Cifras de hoy" className="border-y bg-superficie">
        <Revelar className="mx-auto grid w-full max-w-[1320px] grid-cols-2 lg:grid-cols-4">
          {kpis.map((k, n) => (
            <motion.div key={k.etq} variants={itemRevelar} className={cn("px-4 py-7 sm:px-6 lg:px-8 lg:py-10",
              n % 2 === 1 && "border-l", n >= 2 && "border-t lg:border-t-0", n === 2 && "lg:border-l")}>
              <div className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", k.tono)}><k.icono className="size-4" aria-hidden="true" /></span>{k.etq}
              </div>
              {envios ? <Contador valor={k.valor} formato={k.formato} className="mt-2 block text-4xl font-extrabold tracking-[-0.03em] whitespace-nowrap [font-stretch:105%] lg:text-5xl" />
                : <Skeleton className="mt-2 h-12 w-20" />}
              <div className="mt-1 text-sm text-muted-foreground">{k.sub}</div>
            </motion.div>
          ))}
        </Revelar>
      </section>

      {/* Red logística */}
      <section ref={mapa} id="red" aria-labelledby="titulo-red" className="scroll-mt-16 border-t bg-superficie pt-16 lg:pt-24">
        <Titular etiqueta="Red logística" id="titulo-red" titulo="Cada envío en camino, sobre el mapa"
          texto={<>{activos.length} envíos en camino entre las sucursales de Honduras y el extranjero{cargado && <> · actualizado {haceCuanto(ahora - cargado)}</>}.</>}>
          <span className="flex items-center gap-2 text-sm font-semibold text-ok"><span className="pulso relative size-2 rounded-full bg-ok text-ok" aria-hidden="true" />En vivo</span>
        </Titular>
        <div className="mt-10 border-y bg-card">
          <div className="mx-auto w-full max-w-[1320px] 2xl:border-x">
            {envios ? (
              <RedLogistica envios={e} resaltado={resaltado} onResaltar={setResaltado} onAbrir={(g) => ir(`#/admin/envio/${g}`)}
                enfocar={enfocar} tipo={tipoMapa} onTipo={setTipoMapa} />
            ) : <div className="p-5"><Skeleton className="aspect-[17/10] w-full" /></div>}
          </div>
        </div>
      </section>

      {/* Envíos y actividad */}
      <section aria-labelledby="titulo-envios" className="py-16 lg:py-24">
        <Titular etiqueta="Operación" id="titulo-envios" titulo="Envíos registrados"
          texto={<span className="first-letter:uppercase">{fechaHoy}. Pase el cursor por un envío para ubicarlo en el mapa.</span>}>
          <span className="num text-sm text-muted-foreground">{visibles.length} de {e.length}</span>
        </Titular>

        <div className="mx-auto mt-10 grid w-full max-w-[1320px] grid-cols-1 gap-12 px-4 sm:px-6 lg:px-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            <div className="-mx-1 flex gap-1 overflow-x-auto border-b px-1 [scrollbar-width:none]" role="group" aria-label="Filtrar por estado">
              <LayoutGroup>
                {FILTROS.map((f) => (
                  <button key={f} onClick={() => setFiltro(f)} aria-pressed={filtro === f}
                    className={cn("relative h-11 shrink-0 cursor-pointer px-3 text-sm font-semibold transition-colors",
                      filtro === f ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                    {f}
                    {filtro === f && <motion.span layoutId="filtro" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                  </button>
                ))}
              </LayoutGroup>
            </div>
            {!envios ? (
              <div className="grid gap-px">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="my-2 h-14" />)}</div>
            ) : visibles.length ? (
              <motion.ul layout className="divide-y">
                <AnimatePresence mode="popLayout" initial={false}>
                  {visibles.map((x) => (
                    <motion.li key={x.guia} layout
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
                      <FilaEnvio x={x} resaltado={resaltado === x.guia} destello={destello === x.guia}
                        onResaltar={setResaltado} onVerMapa={() => setEnfocar({ guia: x.guia, vez: Date.now() })} onCambio={cargar} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </motion.ul>
            ) : <Vacio texto="No hay envíos en este estado." />}
          </div>

          {/* En vivo */}
          <aside aria-labelledby="titulo-vivo" className="xl:sticky xl:top-24 xl:self-start">
            <div className="flex items-center justify-between gap-2 border-b pb-3">
              <h3 id="titulo-vivo" className="flex items-center gap-2 font-bold">Actividad en vivo <span className="pulso relative size-2 rounded-full bg-ok text-ok" aria-hidden="true" /></h3>
              <Patron nombre="Observer" />
            </div>
            {feed.length ? (
              <ol className="relative mt-4 ml-1.5 border-l pl-5">
                <AnimatePresence initial={false}>
                  {feed.map((ev) => (
                    <motion.li key={ev.guia + ev.hora + ev.nuevo} layout className="relative pb-5"
                      initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
                      <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-background bg-primary" aria-hidden="true" />
                      <a href={`#/admin/envio/${ev.guia}`} className="group block">
                        <div className="flex flex-wrap items-center gap-2"><span className="guia text-primary group-hover:underline">{ev.guia}</span><Insignia estado={ev.nuevo} /></div>
                        <div className="mt-1 text-sm">{ev.descripcion}</div>
                        <div className="text-xs text-muted-foreground">{hora(ev.hora)}</div>
                      </a>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            ) : <p className="py-6 text-sm text-muted-foreground">Aún no hay movimientos en esta sesión. Use «Simular recorrido» en el menú <MoreHorizontal className="inline size-4" aria-label="⋯" /> de un envío para verlos llegar aquí.</p>}
            <Explica>Cada cambio de estado se publica en el <b>bus de eventos</b>. El suscriptor <code>TransmisorEnVivo</code> lo reenvía a esta pantalla por WebSocket, sin recargar.</Explica>
          </aside>
        </div>
      </section>
    </div>
  );
}

/** Encabezado de sección alineado a la columna del sitio. */
function Titular({ etiqueta, titulo, texto, id, children }: { etiqueta: string; titulo: string; texto: React.ReactNode; id: string; children?: React.ReactNode }) {
  return (
    <Revelar className="mx-auto flex w-full max-w-[1320px] flex-wrap items-end justify-between gap-4 px-4 sm:px-6 lg:px-8">
      <motion.div variants={itemRevelar} className="max-w-2xl">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">{etiqueta}</p>
        <h2 id={id} className="mt-3 text-3xl font-extrabold tracking-[-0.025em] sm:text-5xl">{titulo}</h2>
        <p className="mt-3 text-lg text-muted-foreground">{texto}</p>
      </motion.div>
      {children && <motion.div variants={itemRevelar}>{children}</motion.div>}
    </Revelar>
  );
}

/** Fila de un envío: toda la fila abre el detalle y el botón «⋯» abre el menú de acciones. */
function FilaEnvio({ x, resaltado, destello, onResaltar, onVerMapa, onCambio }: {
  x: Resumen; resaltado: boolean; destello: boolean; onResaltar: (g: string | null) => void; onVerMapa: () => void; onCambio: () => void;
}) {
  const final = esFinal(x.estado);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(x.guia); toast.success("Número de guía copiado", { description: x.guia }); }
    catch { toast.error("No se pudo copiar", { description: "Su navegador no permitió usar el portapapeles." }); }
  };
  const simular = async () => {
    try { await api(`/api/envios/${x.guia}/simular`, { method: "POST" }); toast("Simulación iniciada", { description: `${x.guia} avanzará solo cada 2.5 segundos.` }); onCambio(); }
    catch (e) { toast.error("No se pudo simular", { description: (e as Error).message }); }
  };
  return (
    <div onMouseEnter={() => onResaltar(x.guia)} onMouseLeave={() => onResaltar(null)}
      className={cn("group relative -mx-3 rounded-lg px-3 py-4 transition-colors duration-200 hover:bg-muted/60 has-[>a:focus-visible]:outline-2 has-[>a:focus-visible]:outline-ring",
        resaltado && "bg-muted/60", destello && "bg-accent/15")}>
      <a href={`#/admin/envio/${x.guia}`} className="absolute inset-0 rounded-lg focus-visible:outline-none" aria-label={`Abrir envío ${x.guia}, ${x.estado}`}
        onFocus={() => onResaltar(x.guia)} onBlur={() => onResaltar(null)} />
      <div className="pointer-events-none relative grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 sm:gap-x-4 md:grid-cols-[auto_minmax(10rem,0.75fr)_minmax(0,1.4fr)_auto_6.5rem_auto]">
        <Vehiculo tipo={x.tipo} className="row-span-2 h-5 w-8 md:row-span-1" />
        <div className="min-w-0">
          <div className="guia">{x.guia}</div>
          <div className="truncate text-sm text-muted-foreground"><span className="capitalize">{x.tipo}</span> · {x.cliente_nombre}</div>
        </div>
        <div className="col-start-2 row-start-2 flex min-w-0 items-center gap-2 text-sm md:col-start-auto md:row-start-auto">
          <span className="truncate">{x.origen}</span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{x.tipo === "internacional" ? x.pais_destino : x.destino}</span>
          <span className="hidden shrink-0 text-xs text-muted-foreground 2xl:inline">· {fecha(x.ultimo_movimiento)}</span>
        </div>
        <div className="col-start-3 row-start-1 justify-self-end md:col-start-auto md:row-start-auto md:justify-self-start">
          <Insignia estado={x.estado} />
          {x.simulando && <span className="mt-1 block text-xs font-semibold text-primary">Avanzando solo…</span>}
        </div>
        <span className="num col-start-3 row-start-2 justify-self-end text-sm font-semibold whitespace-nowrap md:col-start-auto md:row-start-auto">{lempiras(x.total)}</span>
        <div className="col-start-4 row-span-2 row-start-1 md:col-start-auto md:row-span-1 md:row-start-auto">
          <MenuFila x={x} final={final} onVerMapa={onVerMapa} copiar={copiar} simular={simular} />
        </div>
      </div>
    </div>
  );
}

function MenuFila({ x, final, onVerMapa, copiar, simular }: { x: Resumen; final: boolean; onVerMapa: () => void; copiar: () => void; simular: () => void }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button className="pointer-events-auto grid size-9 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground data-[state=open]:bg-background"
          aria-label={`Acciones para ${x.guia}`}>
          <MoreHorizontal className="size-5" />
        </button>
      </MenuTrigger>
      <MenuContent>
        <MenuEtiqueta className="guia normal-case">{x.guia}</MenuEtiqueta>
        <MenuItem onSelect={() => ir(`#/admin/envio/${x.guia}`)}><Eye />Abrir detalle<MenuAtajo>↵</MenuAtajo></MenuItem>
        <MenuItem onSelect={onVerMapa} disabled={final}><Locate />Ver en el mapa</MenuItem>
        <MenuItem onSelect={() => ir(`#/rastrear/${x.guia}`)}><MapPin />Ver como cliente</MenuItem>
        <MenuItem onSelect={copiar}><Copy />Copiar número de guía</MenuItem>
        <MenuSeparador />
        <MenuItem onSelect={simular} disabled={final || x.simulando}><Play />{x.simulando ? "Simulando recorrido…" : "Simular recorrido"}</MenuItem>
      </MenuContent>
    </Menu>
  );
}
