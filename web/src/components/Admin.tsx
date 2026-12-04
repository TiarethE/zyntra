/* Área del personal: barra superior oscura (para distinguirla del sitio público) e inicio de sesión. */
import { useState } from "react";
import { motion } from "motion/react";
import { Activity, ArrowRight, Calculator, ChevronDown, Home, MapPin, Code2, ExternalLink, LayoutGrid, LogOut, Moon, ScanLine, Search, Sun } from "lucide-react";
import { useEnVivo } from "@/lib/envivo";
import { ir } from "@/lib/ruta";
import { useSesion } from "@/lib/sesion";
import { cn } from "@/lib/utils";
import { prepararNuevo } from "@/vistas/Nuevo";
import { ATAJO, useAbrirComandos } from "./Comandos";
import { Marca, Vehiculo } from "./Ilustraciones";
import { SaltarContenido, TIPOS_ENVIO } from "./Sitio";
import { Button } from "./ui/button";
import { Menu, MenuCheckbox, MenuContent, MenuEtiqueta, MenuItem, MenuSeparador, MenuTrigger } from "./ui/dropdown-menu";
import { Campo, Input } from "./ui/input";

export const SECCIONES_ADMIN = [
  { id: "", texto: "Panel", icono: LayoutGrid },
  { id: "recepcion", texto: "Recepción", icono: ScanLine },
  { id: "sistema", texto: "Sistema", icono: Activity },
] as const;
const activa = (seccion: string, id: string) => seccion === id || (seccion === "envio" && id === "");

const BTN = "grid size-10 cursor-pointer place-items-center rounded-lg text-white/75 transition-[color,background-color,transform] duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-[0.94] data-[state=open]:bg-white/10 data-[state=open]:text-white";

function EstadoConexion() {
  const { conexion } = useEnVivo();
  const texto = conexion === "viva" ? "En vivo" : conexion === "caida" ? "Sin conexión" : "Conectando…";
  return (
    <span role="status" aria-atomic="true" className="flex items-center gap-2 text-sm font-medium text-white/70">
      <span className={cn("relative size-2 rounded-full", conexion === "viva" ? "pulso bg-ok text-ok" : conexion === "caida" ? "bg-destructive" : "bg-white/40")} aria-hidden="true" />
      {texto}
    </span>
  );
}

export function CabeceraAdmin({ seccion, oscuro, onTema, patrones, onPatrones }: {
  seccion: string; oscuro: boolean; onTema: () => void; patrones: boolean; onPatrones: (v: boolean) => void;
}) {
  const abrir = useAbrirComandos();
  const { perfil, salir } = useSesion();
  const iniciales = perfil?.nombre.split(" ").map((p) => p[0]).slice(0, 2).join("") ?? "";
  return (
    <header className="sticky top-0 z-40 bg-noche text-white shadow-[0_1px_0_oklch(1_0_0/0.06)]">
      <SaltarContenido />
      <div className="cinta-marca h-[3px]" aria-hidden="true" />
      <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center gap-2 px-4 sm:px-6 lg:gap-6 lg:px-8">
        <a href="#/admin" className="flex shrink-0 items-center gap-2.5" aria-label="Zyntra operaciones, ir al panel">
          <Marca />
          <span className="hidden rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold tracking-wide text-white/75 uppercase sm:inline">Operaciones</span>
        </a>

        <nav className="hidden h-full items-stretch gap-1 lg:flex" aria-label="Secciones del personal">
          {SECCIONES_ADMIN.map(({ id, texto }) => {
            const on = activa(seccion, id);
            return (
              <a key={id} href={`#/admin${id ? "/" + id : ""}`} aria-current={on ? "page" : undefined}
                className={cn("relative flex items-center px-3 text-[0.9375rem] font-medium transition-colors duration-150", on ? "text-white" : "text-white/60 hover:text-white")}>
                {texto}
                {on && <motion.span layoutId="nav-admin" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button onClick={abrir} aria-label="Buscar envío o acción"
            className="hidden h-10 w-52 cursor-pointer items-center gap-2.5 rounded-lg border border-white/12 bg-white/6 px-3 text-sm text-white/60 transition-colors duration-150 hover:bg-white/10 hover:text-white md:flex">
            <Search className="size-4" aria-hidden="true" />Buscar envío…
            <kbd className="ml-auto rounded border border-white/15 px-1.5 font-sans text-xs text-white/55">{ATAJO}</kbd>
          </button>
          <button onClick={abrir} aria-label="Buscar envío o acción" className={cn(BTN, "md:hidden")}><Search className="size-5" /></button>
          <span className="hidden px-1 xl:block"><EstadoConexion /></span>

          {/* Recibir paquete + elegir tipo */}
          <div className="hidden sm:flex">
            <a href="#/admin/recepcion" className="flex h-10 items-center gap-2 rounded-l-lg bg-accent pr-3 pl-3.5 text-sm font-bold text-accent-foreground transition-[filter,transform] duration-150 ease-out hover:brightness-105 active:scale-[0.97]">
              <ScanLine className="size-4" aria-hidden="true" />Recibir paquete
            </a>
            <Menu>
              <MenuTrigger asChild>
                <button aria-label="Elegir el tipo del envío" className="grid h-10 w-9 cursor-pointer place-items-center rounded-r-lg border-l border-accent-foreground/20 bg-accent text-accent-foreground transition-[filter,transform] duration-150 ease-out hover:brightness-105 active:scale-[0.94]">
                  <ChevronDown className="size-4" />
                </button>
              </MenuTrigger>
              <MenuContent className="w-72">
                <MenuEtiqueta>Recibir un envío</MenuEtiqueta>
                {TIPOS_ENVIO.map((t) => (
                  <MenuItem key={t.id} onSelect={() => prepararNuevo(t.id)} className="py-2">
                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted"><Vehiculo tipo={t.id} className="!size-auto h-4 w-6" /></span>
                    <span><span className="block font-semibold">{t.nombre}</span><span className="block text-xs text-muted-foreground">{t.detalle}</span></span>
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          </div>

          {/* Cuenta */}
          <Menu>
            <MenuTrigger asChild>
              <button className="flex h-10 cursor-pointer items-center gap-2 rounded-lg pr-1.5 pl-1 text-white/85 transition-colors duration-150 hover:bg-white/10 data-[state=open]:bg-white/10" aria-label={`Cuenta de ${perfil?.nombre}`}>
                <span className="grid size-8 place-items-center rounded-full bg-turquesa/25 text-xs font-bold text-white">{iniciales}</span>
                <ChevronDown className="hidden size-4 text-white/60 sm:block" aria-hidden="true" />
              </button>
            </MenuTrigger>
            <MenuContent className="w-72">
              <div className="px-2.5 py-2">
                <div className="font-semibold">{perfil?.nombre}</div>
                <div className="text-xs text-muted-foreground first-letter:uppercase">{perfil?.rol} · {perfil?.sucursal.nombre}</div>
              </div>
              <MenuSeparador />
              {SECCIONES_ADMIN.map(({ id, texto, icono: Icono }) => (
                <MenuItem key={id} onSelect={() => ir(`#/admin${id ? "/" + id : ""}`)} className="lg:hidden"><Icono />{texto}</MenuItem>
              ))}
              <MenuSeparador className="lg:hidden" />
              <MenuItem onSelect={onTema}>{oscuro ? <Sun /> : <Moon />}{oscuro ? "Usar tema claro" : "Usar tema oscuro"}</MenuItem>
              <MenuCheckbox checked={patrones} onCheckedChange={(v) => onPatrones(!!v)}><Code2 />Mostrar patrones de diseño</MenuCheckbox>
              <MenuItem onSelect={() => ir("#/inicio")}><ExternalLink />Ver el sitio de clientes</MenuItem>
              <MenuSeparador />
              <MenuItem onSelect={async () => { await salir(); ir("#/admin"); }} peligro><LogOut />Cerrar sesión</MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>
    </header>
  );
}

/** Pantalla de acceso del personal. */
export function Acceso() {
  const { entrar } = useSesion();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !clave) { setError("Escriba su correo y su contraseña."); return; }
    setEnviando(true); setError(null);
    try { await entrar(email, clave); }
    catch (err) { setError((err as Error).message); }
    finally { setEnviando(false); }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-noche text-white lg:block">
        <div aria-hidden="true" className="absolute inset-0 [background-image:radial-gradient(oklch(1_0_0/0.08)_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <a href="#/inicio"><Marca tamano="lg" /></a>
          <div>
            <p className="text-sm font-semibold tracking-wide text-turquesa uppercase">Operaciones</p>
            <h1 className="mt-3 max-w-md text-4xl font-extrabold tracking-[-0.025em]">Recepción, bodega y red de envíos en un solo lugar.</h1>
            <ul className="mt-8 grid max-w-md gap-3 text-white/75">
              <li className="flex gap-3"><ScanLine className="mt-0.5 size-5 shrink-0 text-turquesa" aria-hidden="true" />Reciba paquetes en mostrador con el escáner de peso, medidas y rayos X.</li>
              <li className="flex gap-3"><LayoutGrid className="mt-0.5 size-5 shrink-0 text-turquesa" aria-hidden="true" />Siga cada envío en el mapa y muévalo de estado.</li>
              <li className="flex gap-3"><Activity className="mt-0.5 size-5 shrink-0 text-turquesa" aria-hidden="true" />Vigile los avisos al cliente y el estado del sistema.</li>
            </ul>
          </div>
          <p className="text-xs text-white/45">Acceso solo para personal de Zyntra.</p>
        </div>
      </div>

      <div className="flex flex-col justify-center px-4 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <a href="#/inicio" className="mb-10 block lg:hidden"><Marca /></a>

          {/* Primero los clientes: el sitio es para el público */}
          <section aria-labelledby="titulo-cliente" className="rounded-2xl border-2 border-primary/30 bg-turquesa-suave p-6">
            <h2 id="titulo-cliente" className="text-2xl font-extrabold tracking-[-0.02em]">¿Es cliente?</h2>
            <p className="mt-1 text-muted-foreground">No necesita cuenta. Esto es lo que puede hacer:</p>
            <div className="mt-5 grid gap-3">
              <a href="#/rastrear" className="flex min-h-14 items-center gap-3 rounded-xl bg-primary px-5 text-lg font-bold text-primary-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-primary/90 active:scale-[0.98]">
                <MapPin className="size-5" aria-hidden="true" />Rastrear mi paquete<ArrowRight className="ml-auto size-5" aria-hidden="true" />
              </a>
              <a href="#/cotizar" className="flex min-h-14 items-center gap-3 rounded-xl border-2 border-primary bg-card px-5 text-lg font-bold text-primary transition-[background-color,transform] duration-150 ease-out hover:bg-background active:scale-[0.98]">
                <Calculator className="size-5" aria-hidden="true" />Cotizar un envío<ArrowRight className="ml-auto size-5" aria-hidden="true" />
              </a>
              <a href="#/inicio" className="flex min-h-12 items-center gap-3 rounded-xl px-5 font-semibold text-foreground/80 transition-colors duration-150 hover:bg-background">
                <Home className="size-5" aria-hidden="true" />Volver al inicio
              </a>
            </div>
          </section>

          <div className="my-10 flex items-center gap-3 text-sm font-semibold text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />Personal de Zyntra<span className="h-px flex-1 bg-border" />
          </div>

          <h2 className="text-2xl font-extrabold tracking-[-0.02em]">Iniciar sesión</h2>
          <p className="mt-1 text-muted-foreground">Use la cuenta que le asignó su sucursal.</p>
          <form onSubmit={enviar} noValidate className="mt-6 grid gap-4">
            <Campo etiqueta="Correo">
              <Input type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="nombre@zyntra.hn" />
            </Campo>
            <Campo etiqueta="Contraseña">
              <Input type="password" autoComplete="current-password" value={clave} onChange={(e) => { setClave(e.target.value); setError(null); }} />
            </Campo>
            {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{error}</p>}
            <Button type="submit" size="lg" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
