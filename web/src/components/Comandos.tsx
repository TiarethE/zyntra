/* Paleta de comandos (⌘K / Ctrl+K): buscar envíos, ir a una sección o hacer una acción. */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { Activity, Code2, CornerDownLeft, LayoutGrid, MapPin, Moon, PackagePlus, Search, Sun } from "lucide-react";
import { api } from "@/lib/api";
import { lempiras } from "@/lib/formato";
import type { Resumen, TipoEnvio } from "@/lib/tipos";
import { ir } from "@/lib/ruta";
import { cn } from "@/lib/utils";
import { prepararNuevo } from "@/vistas/Nuevo";
import { Insignia } from "./Comun";
import { Vehiculo } from "./Ilustraciones";

const Contexto = createContext<() => void>(() => {});
/** Abre la paleta desde cualquier botón. */
export const useAbrirComandos = () => useContext(Contexto);

const esMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const ATAJO = esMac ? "⌘K" : "Ctrl K";

interface Opcion { id: string; grupo: string; texto: string; detalle?: ReactNode; icono: ReactNode; hacer: () => void; buscar: string }

export function ProveedorComandos({ children, oscuro, onTema, patrones, onPatrones }: {
  children: ReactNode; oscuro: boolean; onTema: () => void; patrones: boolean; onPatrones: (v: boolean) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [envios, setEnvios] = useState<Resumen[]>([]);
  const [activo, setActivo] = useState(0);
  const lista = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setAbierto((v) => !v); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  useEffect(() => {
    if (!abierto) return;
    setTexto(""); setActivo(0);
    api<Resumen[]>("/api/envios").then(setEnvios).catch(() => {});
  }, [abierto]);

  const opciones = useMemo<Opcion[]>(() => {
    const nuevo = (t: TipoEnvio, nombre: string): Opcion => ({
      id: "nuevo-" + t, grupo: "Acciones", texto: `Recibir envío ${nombre}`, icono: <Vehiculo tipo={t} className="h-3.5 w-5" />,
      hacer: () => prepararNuevo(t), buscar: `nuevo crear envio ${nombre} ${t}`,
    });
    const acciones: Opcion[] = [
      nuevo("nacional", "nacional"), nuevo("express", "express"), nuevo("internacional", "internacional"),
      { id: "tema", grupo: "Acciones", texto: oscuro ? "Usar tema claro" : "Usar tema oscuro", icono: oscuro ? <Sun /> : <Moon />, hacer: onTema, buscar: "tema oscuro claro modo noche" },
      { id: "patrones", grupo: "Acciones", texto: patrones ? "Ocultar patrones de diseño" : "Mostrar patrones de diseño", icono: <Code2 />, hacer: () => onPatrones(!patrones), buscar: "patrones diseño factory decorator observer state" },
    ];
    const secciones: Opcion[] = [
      { id: "panel", grupo: "Ir a", texto: "Panel", icono: <LayoutGrid />, hacer: () => ir("#/admin"), buscar: "panel inicio mapa operaciones" },
      { id: "nuevo", grupo: "Ir a", texto: "Recepción", icono: <PackagePlus />, hacer: () => ir("#/admin/recepcion"), buscar: "recepcion recibir nuevo escaner mostrador" },
      { id: "rastrear", grupo: "Ir a", texto: "Vista del cliente", icono: <MapPin />, hacer: () => ir("#/rastrear"), buscar: "rastrear buscar guia cliente publico" },
      { id: "sistema", grupo: "Ir a", texto: "Sistema", icono: <Activity />, hacer: () => ir("#/admin/sistema"), buscar: "sistema bus eventos sms" },
    ];
    const deEnvios: Opcion[] = envios.map((e) => ({
      id: e.guia, grupo: "Envíos", texto: e.guia,
      detalle: <span className="flex min-w-0 items-center gap-2"><span className="truncate">{e.cliente_nombre} · {e.tipo === "internacional" ? e.pais_destino : e.destino}</span><Insignia estado={e.estado} className="hidden sm:inline-flex" /></span>,
      icono: <Vehiculo tipo={e.tipo} className="h-3.5 w-5" />, hacer: () => ir(`#/admin/envio/${e.guia}`),
      buscar: `${e.guia} ${e.cliente_nombre} ${e.origen} ${e.destino} ${e.pais_destino} ${e.estado} ${e.tipo} ${lempiras(e.total)}`,
    }));
    const q = texto.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const pasa = (o: Opcion) => !q || q.split(/\s+/).every((p) => o.buscar.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(p));
    const r = [...(q ? deEnvios.filter(pasa) : deEnvios.slice(0, 4)), ...acciones.filter(pasa), ...secciones.filter(pasa)];
    const guia = texto.trim().toUpperCase();
    if (/^ZYN-\d{3,8}$/.test(guia) && !envios.some((e) => e.guia === guia)) {
      r.unshift({ id: "rastrear-" + guia, grupo: "Envíos", texto: `Rastrear ${guia}`, icono: <Search />, hacer: () => ir(`#/rastrear/${guia}`), buscar: "" });
    }
    return r;
  }, [texto, envios, oscuro, patrones, onTema, onPatrones]);

  useEffect(() => { setActivo(0); }, [texto]);
  useEffect(() => { lista.current?.querySelector(`[data-indice="${activo}"]`)?.scrollIntoView({ block: "nearest" }); }, [activo]);

  const ejecutar = (o?: Opcion) => { if (!o) return; setAbierto(false); setTimeout(o.hacer, 0); };
  const grupos = opciones.reduce<Record<string, { o: Opcion; n: number }[]>>((acc, o, n) => ((acc[o.grupo] ??= []).push({ o, n }), acc), {});

  return (
    <Contexto.Provider value={() => setAbierto(true)}>
      {children}
      <Dialog.Root open={abierto} onOpenChange={setAbierto}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-noche/50 backdrop-blur-[2px]" />
          <Dialog.Content aria-describedby={undefined}
            className="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-2xl focus:outline-none">
            <div>
              <Dialog.Title className="sr-only">Buscar y ejecutar comandos</Dialog.Title>
              <div className="flex items-center gap-3 border-b px-4">
                <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)}
                  role="combobox" aria-expanded="true" aria-controls="comandos-lista" aria-activedescendant={opciones[activo] ? `cmd-${opciones[activo].id}` : undefined}
                  aria-label="Buscar envío, cliente o acción" placeholder="Buscar envío, cliente o acción…" autoComplete="off" spellCheck={false}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") { e.preventDefault(); setActivo((a) => Math.min(opciones.length - 1, a + 1)); }
                    if (e.key === "ArrowUp") { e.preventDefault(); setActivo((a) => Math.max(0, a - 1)); }
                    if (e.key === "Enter") { e.preventDefault(); ejecutar(opciones[activo]); }
                  }}
                  className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
                <kbd className="hidden rounded border px-1.5 py-0.5 text-xs text-muted-foreground sm:inline">Esc</kbd>
              </div>
              <div ref={lista} id="comandos-lista" role="listbox" aria-label="Resultados" className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
                {opciones.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No hay resultados para «{texto}».</p>}
                {Object.entries(grupos).map(([grupo, items]) => (
                  <div key={grupo} role="group" aria-label={grupo} className="mb-1">
                    <div className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{grupo}</div>
                    {items.map(({ o, n }) => (
                      <div key={o.id} id={`cmd-${o.id}`} role="option" aria-selected={n === activo} data-indice={n}
                        onPointerMove={() => setActivo(n)} onClick={() => ejecutar(o)}
                        className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm [&_svg:not(.h-3\\.5)]:size-4 [&_svg:not(.h-3\\.5)]:text-muted-foreground",
                          n === activo && "bg-muted")}>
                        <span className="grid w-5 shrink-0 place-items-center">{o.icono}</span>
                        <span className={cn("shrink-0 font-semibold", o.grupo === "Envíos" && "guia")}>{o.texto}</span>
                        {o.detalle && <span className="min-w-0 flex-1 text-muted-foreground">{o.detalle}</span>}
                        {n === activo && <CornerDownLeft className="ml-auto shrink-0" aria-hidden="true" />}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 border-t px-4 py-2.5 text-xs text-muted-foreground">
                <span><kbd className="font-sans">↑ ↓</kbd> moverse</span><span><kbd className="font-sans">↵</kbd> abrir</span>
                <span className="ml-auto">{ATAJO} para abrir de nuevo</span>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Contexto.Provider>
  );
}
