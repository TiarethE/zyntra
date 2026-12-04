/* Sitio público (clientes): barra de navegación superior y pie de página. */
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Calculator, Home, LogIn, MapPin, Menu as MenuIcono, Moon, Sun, TabletSmartphone } from "lucide-react";
import { ir } from "@/lib/ruta";
import type { Catalogo, TipoEnvio } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Marca } from "./Ilustraciones";
import { CreditosFotos } from "./Foto";
import { Menu, MenuContent, MenuEtiqueta, MenuItem, MenuSeparador, MenuTrigger } from "./ui/dropdown-menu";

export const SECCIONES_PUBLICAS = [
  { id: "inicio", texto: "Inicio", icono: Home },
  { id: "cotizar", texto: "Cotizar", icono: Calculator },
  { id: "rastrear", texto: "Rastrear", icono: MapPin },
] as const;

export const TIPOS_ENVIO: { id: TipoEnvio; nombre: string; detalle: string }[] = [
  { id: "nacional", nombre: "Nacional", detalle: "A cualquier ciudad del país" },
  { id: "express", nombre: "Express", detalle: "Prioridad en ruta, hasta 30 kg" },
  { id: "internacional", nombre: "Internacional", detalle: "Al extranjero, pasa por aduana" },
];

export const ICONO_BTN = "grid size-10 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-[color,background-color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.94] data-[state=open]:bg-muted data-[state=open]:text-foreground";

/** Sombra de la barra solo cuando la página ya bajó un poco. */
function useBajo() {
  const [bajo, setBajo] = useState(false);
  useEffect(() => {
    const f = () => setBajo(window.scrollY > 8);
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return bajo;
}

export function SaltarContenido() {
  return <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-foreground">Saltar al contenido</a>;
}

export function Cabecera({ ruta, oscuro, onTema }: { ruta: string; oscuro: boolean; onTema: () => void }) {
  const bajo = useBajo();
  return (
    <header className={cn("sticky top-0 z-40 border-b border-transparent bg-background/80 backdrop-blur-xl backdrop-saturate-150 transition-[border-color,box-shadow] duration-200", bajo && "border-border shadow-[0_8px_24px_-18px_oklch(0.25_0.05_245/0.35)]")}>
      <SaltarContenido />
      <div className="cinta-marca h-[3px]" aria-hidden="true" />
      <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center gap-2 px-4 sm:px-6 lg:gap-8 lg:px-8">
        <a href="#/inicio" className="flex shrink-0 items-center gap-2.5" aria-label="Zyntra, ir al inicio">
          <Marca />
        </a>

        <nav className="hidden h-full items-stretch gap-1 md:flex" aria-label="Secciones">
          {SECCIONES_PUBLICAS.map(({ id, texto }) => {
            const on = ruta === id;
            return (
              <a key={id} href={`#/${id}`} aria-current={on ? "page" : undefined}
                className={cn("relative flex items-center px-3 text-[0.9375rem] font-medium transition-colors duration-150", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                {texto}
                {on && <motion.span layoutId="nav-publica" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button onClick={onTema} className={ICONO_BTN} aria-label={oscuro ? "Usar tema claro" : "Usar tema oscuro"}>
            {oscuro ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <a href="#/admin" className="hidden h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-[color,background-color] duration-150 hover:bg-muted hover:text-foreground sm:flex">
            <LogIn className="size-4" aria-hidden="true" />Acceso empleados
          </a>
          <a href="#/cotizar" className="hidden h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary/90 active:scale-[0.97] sm:flex">
            Cotizar envío
          </a>
          <Menu>
            <MenuTrigger asChild>
              <button className={cn(ICONO_BTN, "md:hidden")} aria-label="Abrir el menú"><MenuIcono className="size-5" /></button>
            </MenuTrigger>
            <MenuContent className="w-64">
              <MenuEtiqueta>Zyntra</MenuEtiqueta>
              {SECCIONES_PUBLICAS.map(({ id, texto, icono: Icono }) => (
                <MenuItem key={id} onSelect={() => ir(`#/${id}`)} className={cn(ruta === id && "font-semibold text-primary [&_svg]:text-primary")}><Icono />{texto}</MenuItem>
              ))}
              <MenuSeparador />
              <MenuItem onSelect={() => ir("#/admin")}><LogIn />Acceso empleados</MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>
    </header>
  );
}

export function Pie({ catalogo }: { catalogo: Catalogo | null }) {
  const [guia, setGuia] = useState("");
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const g = guia.trim().toUpperCase();
    ir(g ? `#/rastrear/${g}` : "#/rastrear");
  };
  return (
    <footer className="relative overflow-hidden bg-noche text-white">
      <div className="cinta-marca h-1" aria-hidden="true" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-[30%] size-96 rounded-full bg-turquesa opacity-[0.12] blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute top-10 -right-20 size-80 rounded-full bg-violeta opacity-[0.14] blur-3xl" />
      {/* Llamado a la acción */}
      <div className="relative mx-auto grid w-full max-w-[1320px] gap-8 px-4 py-14 sm:px-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center lg:px-8 lg:py-20">
        <div>
          <p className="text-sm font-semibold tracking-wide text-turquesa uppercase">Rastreo en línea</p>
          <h2 className="mt-2 max-w-lg text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">¿Ya tiene un número de guía?</h2>
          <p className="mt-3 max-w-md text-white/70">Vea en qué etapa va su paquete, sin registrarse y sin llamar a la sucursal.</p>
        </div>
        <form onSubmit={enviar} className="flex flex-col gap-3 sm:flex-row" role="search">
          <label htmlFor="pie-guia" className="sr-only">Número de guía</label>
          <input id="pie-guia" value={guia} onChange={(e) => setGuia(e.target.value)} placeholder="ZYN-10000101" autoComplete="off" spellCheck={false}
            className="guia h-12 w-full min-w-0 rounded-lg border border-white/15 bg-white/8 px-4 text-base text-white uppercase placeholder:text-white/40 placeholder:normal-case focus:border-turquesa focus:outline-none sm:flex-1" />
          <button type="submit" className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-5 font-bold text-accent-foreground transition-[filter,transform] duration-150 ease-out hover:brightness-105 active:scale-[0.97]">
            Rastrear<ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </form>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-2 gap-8 px-4 py-12 text-sm sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-8">
          <div className="col-span-2 md:col-span-1">
            <a href="#/inicio" className="flex items-center gap-2.5" aria-label="Zyntra, ir al inicio">
              <Marca lema="Envíos desde Honduras" />
            </a>
            <p className="mt-3 max-w-xs text-white/60">Envíos desde Honduras hacia todo el país y el resto del mundo.</p>
          </div>
          <ColumnaPie titulo="Servicios">
            {TIPOS_ENVIO.map((t) => <li key={t.id}><a href={`#/cotizar/${t.id}`} className="text-white/70 hover:text-white">Envío {t.nombre.toLowerCase()}</a></li>)}
          </ColumnaPie>
          <ColumnaPie titulo="Clientes">
            <li><a href="#/cotizar" className="text-white/70 hover:text-white">Cotizar un envío</a></li>
            <li><a href="#/rastrear" className="text-white/70 hover:text-white">Rastrear un paquete</a></li>
            <li><a href="#/autoservicio" className="inline-flex items-center gap-1.5 text-white/70 hover:text-white"><TabletSmartphone className="size-3.5" aria-hidden="true" />Autoservicio en sucursal</a></li>
          </ColumnaPie>
          <ColumnaPie titulo="Sucursales">
            {(catalogo?.sucursales ?? []).map((s) => <li key={s.id} className="text-white/70"><span className="text-white/90">{s.ciudad}</span> · {s.direccion}</li>)}
          </ColumnaPie>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-white/50 sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Zyntra · Proyecto académico</span>
          <CreditosFotos className="order-last w-full md:order-none md:w-auto" />
          <a href="#/admin" className="inline-flex items-center gap-1.5 hover:text-white"><LogIn className="size-3.5" aria-hidden="true" />Acceso del personal</a>
        </div>
      </div>
    </footer>
  );
}

function ColumnaPie({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-white/55 uppercase"><span className="h-0.5 w-4 rounded-full bg-accent" aria-hidden="true" />{titulo}</h3>
      <ul className="grid gap-2">{children}</ul>
    </div>
  );
}
