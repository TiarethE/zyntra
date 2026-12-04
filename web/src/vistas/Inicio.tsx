/* Página principal para clientes: qué ofrece Zyntra y cómo se envía un paquete. */
import { useRef } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle, ArrowRight, Calculator, MapPin, PackageCheck, ScanLine, Store, TabletSmartphone, UserRound,
} from "lucide-react";
import type { Catalogo } from "@/lib/tipos";
import { ir } from "@/lib/ruta";
import { TONOS } from "@/lib/tonos";
import { cn } from "@/lib/utils";
import { CarruselTipos } from "@/components/Carrusel";
import { MapaRed } from "@/components/Mapa";
import { Revelar, itemRevelar } from "@/components/Revelar";
import { Foto } from "@/components/Foto";

const PASOS = [
  { titulo: "Cotice en línea", texto: "Elija el tipo de envío y una idea del peso y las medidas. Le damos un precio estimado al momento.", icono: Calculator, enlace: "Cotizar ahora", href: "#/cotizar", tono: TONOS.turquesa },
  { titulo: "Lleve su paquete a la sucursal", texto: "Lo atiende un asesor en mostrador, o lo hace usted mismo en la pantalla de autoservicio.", icono: Store, enlace: "Ver sucursales", href: "#sucursales", tono: TONOS.cielo },
  { titulo: "Pasa por el escáner", texto: "Pesamos, medimos y revisamos con rayos X que no haya nada peligroso. Con esa lectura se fija el precio final.", icono: ScanLine, enlace: "Qué no se puede enviar", href: "#restringidos", tono: TONOS.violeta },
  { titulo: "Rastree hasta la entrega", texto: "Recibe su número de guía y un aviso por correo cada vez que su paquete avanza.", icono: PackageCheck, enlace: "Rastrear un paquete", href: "#/rastrear", tono: TONOS.naranja },
];

const PIN = [TONOS.naranja, TONOS.turquesa, TONOS.violeta, TONOS.cielo];

export function Inicio({ catalogo }: { catalogo: Catalogo }) {
  const sucursales = useRef<HTMLElement>(null);
  const restringidos = useRef<HTMLElement>(null);
  const bajarA = (r: React.RefObject<HTMLElement | null>) => r.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const enlace = (href: string) => (ev: React.MouseEvent) => {
    if (href === "#sucursales") { ev.preventDefault(); bajarA(sucursales); }
    if (href === "#restringidos") { ev.preventDefault(); bajarA(restringidos); }
  };

  return (
    <div>
      <CarruselTipos catalogo={catalogo} enCamino={null} onCotizar={(t) => ir(`#/cotizar/${t}`)} onVerMapa={() => bajarA(sucursales)} />

      {/* Dos formas de enviar */}
      <section aria-labelledby="titulo-formas" className="relative overflow-hidden border-y bg-superficie py-16 lg:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-[8%] size-80 rounded-full bg-turquesa opacity-15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-[5%] size-80 rounded-full bg-accent opacity-15 blur-3xl" />
        <Titular etiqueta="En sucursal" tono="text-naranja" id="titulo-formas" titulo="Dos formas de dejar su paquete"
          texto="Elija la que le quede mejor. En las dos, el paquete pasa por el mismo escáner de seguridad antes de entrar a bodega." />
        <Revelar className="relative mx-auto mt-12 grid w-full max-w-[1320px] grid-cols-1 gap-x-12 gap-y-12 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <motion.div variants={itemRevelar}>
            <div className="relative mb-6 aspect-[16/10] overflow-hidden rounded-2xl shadow-[0_24px_48px_-28px_oklch(0.25_0.05_245/0.5)]">
              <Foto nombre="mostrador" sizes="(min-width: 768px) 45vw, 100vw" />
              <span className="absolute top-4 left-4 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">Mostrador</span>
            </div>
            <div className="border-t-[3px] border-primary pt-6">
            <span className="grid size-14 place-items-center rounded-2xl bg-turquesa-suave"><UserRound className="size-7 text-primary" strokeWidth={1.7} aria-hidden="true" /></span>
            <h3 className="mt-5 text-2xl font-bold">Con un asesor, en mostrador</h3>
            <p className="mt-2 max-w-md text-muted-foreground">Un empleado toma sus datos y los del destinatario, pasa el paquete por el escáner y le entrega el recibo con su número de guía.</p>
            <ul className="mt-4 grid gap-1.5 text-sm">
              <li>· Ideal si envía varios paquetes o necesita ayuda con la aduana</li>
              <li>· Puede pagar en efectivo o con tarjeta</li>
            </ul>
            </div>
          </motion.div>
          <motion.div variants={itemRevelar}>
            <div className="relative mb-6 aspect-[16/10] overflow-hidden rounded-2xl shadow-[0_24px_48px_-28px_oklch(0.25_0.05_245/0.5)]">
              <Foto nombre="autoservicio" sizes="(min-width: 768px) 45vw, 100vw" />
              <span className="absolute top-4 left-4 rounded-full bg-noche px-3 py-1 text-xs font-bold text-white">Autoservicio</span>
            </div>
            <div className="border-t-[3px] border-accent pt-6">
            <span className="grid size-14 place-items-center rounded-2xl bg-naranja-suave"><TabletSmartphone className="size-7 text-naranja" strokeWidth={1.7} aria-hidden="true" /></span>
            <h3 className="mt-5 text-2xl font-bold">Autoservicio, sin hacer fila</h3>
            <p className="mt-2 max-w-md text-muted-foreground">En la pantalla táctil de la sucursal usted declara el contenido, coloca el paquete en la banda del escáner y recibe su guía en unos minutos.</p>
            <a href="#/autoservicio" className="group mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-naranja">
              Probar el autoservicio<ArrowRight className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
            </div>
          </motion.div>
        </Revelar>
      </section>

      {/* Cómo funciona */}
      <section aria-labelledby="titulo-pasos" className="py-16 lg:py-24">
        <Titular etiqueta="Cómo funciona" tono="text-violeta" id="titulo-pasos" titulo="De su casa a la entrega, en cuatro pasos"
          texto="Cada envío sigue el mismo camino, y usted puede verlo en todo momento." />
        <Revelar className="mx-auto mt-12 grid w-full max-w-[1320px] grid-cols-1 gap-x-10 gap-y-10 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {PASOS.map((p, n) => (
            <motion.div key={p.titulo} variants={itemRevelar} className={cn("border-t-[3px] pt-6", p.tono.borde)}>
              <div className="flex items-center justify-between">
                <span className={cn("num text-sm font-bold", p.tono.texto)}>{String(n + 1).padStart(2, "0")}</span>
                <span className={cn("grid size-11 place-items-center rounded-xl", p.tono.fondo)}><p.icono className={cn("size-5.5", p.tono.texto)} strokeWidth={1.8} aria-hidden="true" /></span>
              </div>
              <h3 className="mt-6 text-xl font-bold">{p.titulo}</h3>
              <p className="mt-2 text-muted-foreground">{p.texto}</p>
              <a href={p.href} onClick={enlace(p.href)} className={cn("group mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold", p.tono.texto)}>
                {p.enlace}<ArrowRight className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
            </motion.div>
          ))}
        </Revelar>
      </section>

      {/* Artículos restringidos */}
      <section ref={restringidos} aria-labelledby="titulo-restringidos" className="scroll-mt-16 border-t bg-superficie py-16 lg:py-24">
        <Titular etiqueta="Seguridad" tono="text-coral" id="titulo-restringidos" titulo="Lo que no puede viajar"
          texto={`El escáner de cada sucursal revisa el paquete con rayos X. Si encuentra alguno de estos artículos, o el paquete pasa de ${Number(catalogo.limites.peso_kg)} kg o de ${Number(catalogo.limites.lado_cm)} cm por lado, no puede ingresar.`} />
        <Revelar className="mx-auto mt-12 grid w-full max-w-[1320px] grid-cols-1 gap-px overflow-hidden px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {catalogo.restringidos.map((a) => (
            <motion.div key={a.nombre} variants={itemRevelar} className="flex gap-3 border-t py-5 pr-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coral-suave"><AlertTriangle className="size-5 text-coral" aria-hidden="true" /></span>
              <div>
                <h3 className="font-semibold">{a.nombre}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{a.motivo}</p>
              </div>
            </motion.div>
          ))}
        </Revelar>
      </section>

      {/* Sucursales */}
      <section ref={sucursales} aria-labelledby="titulo-sucursales" className="scroll-mt-16 py-16 lg:py-24">
        <Titular etiqueta="Sucursales" id="titulo-sucursales" titulo="Cuatro sucursales, todo el país"
          texto="Todas tienen mostrador, autoservicio y escáner de ingreso. Desde ahí su paquete sale a cualquier ciudad de Honduras o al extranjero." />
        <div className="mx-auto mt-10 grid w-full max-w-[1320px] grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:px-8">
          <div className="overflow-hidden rounded-2xl border bg-card"><MapaRed envios={[]} /></div>
          <Revelar className="grid gap-px">
            {catalogo.sucursales.map((s) => (
              <motion.div key={s.id} variants={itemRevelar} className="flex items-start gap-3 border-b py-4 first:border-t">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", PIN[(s.id - 1) % PIN.length].fondo)}><MapPin className={cn("size-5", PIN[(s.id - 1) % PIN.length].texto)} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{s.ciudad}{s.id === 1 && <span className="ml-2 rounded bg-accent/20 px-1.5 text-[0.6875rem] font-bold text-accent-foreground dark:text-accent">SEDE</span>}</h3>
                  <p className="text-sm text-muted-foreground">{s.nombre} · {s.direccion}</p>
                </div>
              </motion.div>
            ))}
          </Revelar>
        </div>
      </section>
    </div>
  );
}

export function Titular({ etiqueta, titulo, texto, id, tono = "text-primary", children }: { etiqueta: string; titulo: string; texto: React.ReactNode; id: string; tono?: string; children?: React.ReactNode }) {
  return (
    <Revelar className="mx-auto flex w-full max-w-[1320px] flex-wrap items-end justify-between gap-4 px-4 sm:px-6 lg:px-8">
      <motion.div variants={itemRevelar} className="max-w-2xl">
        <p className={cn("flex items-center gap-2 text-sm font-semibold tracking-wide uppercase", tono)}><span className="h-0.5 w-6 rounded-full bg-current" aria-hidden="true" />{etiqueta}</p>
        <h2 id={id} className="mt-3 text-3xl font-extrabold tracking-[-0.025em] sm:text-5xl">{titulo}</h2>
        <p className="mt-3 text-lg text-muted-foreground">{texto}</p>
      </motion.div>
      {children && <motion.div variants={itemRevelar}>{children}</motion.div>}
    </Revelar>
  );
}
