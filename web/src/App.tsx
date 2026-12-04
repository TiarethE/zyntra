import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { api } from "@/lib/api";
import { ProveedorEnVivo } from "@/lib/envivo";
import { useRuta, type Ruta } from "@/lib/ruta";
import { ProveedorSesion, useSesion } from "@/lib/sesion";
import type { Catalogo } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Acceso, CabeceraAdmin } from "@/components/Admin";
import { ProveedorComandos } from "@/components/Comandos";
import { Festejo, ProveedorPatrones } from "@/components/Comun";
import { Vacio } from "@/components/Ilustraciones";
import { Cabecera, Pie } from "@/components/Sitio";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Autoservicio } from "@/vistas/Autoservicio";
import { Cotizar } from "@/vistas/Cotizar";
import { Envio } from "@/vistas/Envio";
import { Inicio } from "@/vistas/Inicio";
import { Nuevo } from "@/vistas/Nuevo";
import { Panel } from "@/vistas/Panel";
import { Rastrear } from "@/vistas/Rastrear";
import { Sistema } from "@/vistas/Sistema";

const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ProveedorSesion>
        <TooltipProvider>
          <Aplicacion />
        </TooltipProvider>
      </ProveedorSesion>
    </MotionConfig>
  );
}

/** Tres áreas: el sitio de clientes, el autoservicio de sucursal y el área del personal. */
function Aplicacion() {
  const ruta = useRuta();
  const sesion = useSesion();
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [errorInicio, setErrorInicio] = useState(false);
  const [oscuro, setOscuro] = useState(() => document.documentElement.classList.contains("dark"));
  const [patrones, setPatrones] = useState(() => leer("zyntra-patrones") === "1");

  useEffect(() => { api<Catalogo>("/api/catalogo").then(setCatalogo).catch(() => setErrorInicio(true)); }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", oscuro); }, [oscuro]);

  const cambiarTema = () => setOscuro((o) => { guardar("zyntra-tema", o ? "claro" : "oscuro"); return !o; });
  const cambiarPatrones = (v: boolean) => { setPatrones(v); guardar("zyntra-patrones", v ? "1" : ""); };

  const area = ruta.nombre === "admin" ? "admin" : ruta.nombre === "autoservicio" ? "kiosco" : "publico";
  const toaster = <Toaster position="bottom-right" theme={oscuro ? "dark" : "light"} richColors closeButton offset={{ bottom: 24 }} mobileOffset={{ bottom: 16 }} />;

  if (errorInicio) return <div className="p-8"><Vacio texto="No se pudo conectar con el servidor de Zyntra. Revise que «python -m interfaz» esté corriendo." /></div>;
  if (!catalogo || sesion.revisando) return <div className="mx-auto max-w-5xl p-8"><Skeleton className="h-96" /></div>;

  // Autoservicio: pantalla completa, sin la navegación del sitio.
  if (area === "kiosco") return <>{<Autoservicio catalogo={catalogo} sucursalId={ruta.param} />}{toaster}</>;

  // Área del personal: pide iniciar sesión.
  if (area === "admin") {
    if (!sesion.perfil) return <>{<Acceso />}{toaster}</>;
    const seccion = ruta.param ?? "";
    let vista: ReactNode;
    if (seccion === "recepcion") vista = <Nuevo catalogo={catalogo} />;
    else if (seccion === "envio") vista = <Envio guia={ruta.extra} />;
    else if (seccion === "sistema") vista = <Sistema />;
    else vista = <Panel />;
    return (
      <ProveedorEnVivo token={sesion.token}>
        <ProveedorPatrones value={patrones}>
          <ProveedorComandos oscuro={oscuro} onTema={cambiarTema} patrones={patrones} onPatrones={cambiarPatrones}>
            <div className="flex min-h-dvh flex-col">
              <CabeceraAdmin seccion={seccion} oscuro={oscuro} onTema={cambiarTema} patrones={patrones} onPatrones={cambiarPatrones} />
              <Contenido ruta={ruta} completa={seccion === ""}>{vista}</Contenido>
            </div>
            <Festejo />
            {toaster}
          </ProveedorComandos>
        </ProveedorPatrones>
      </ProveedorEnVivo>
    );
  }

  // Sitio de clientes.
  let vista: ReactNode;
  if (ruta.nombre === "cotizar") vista = <Cotizar catalogo={catalogo} tipoInicial={ruta.param} />;
  else if (ruta.nombre === "rastrear") vista = <Rastrear guia={ruta.param} />;
  else vista = <Inicio catalogo={catalogo} />;
  return (
    <ProveedorEnVivo guia={ruta.nombre === "rastrear" ? ruta.param?.toUpperCase() : undefined}>
      <ProveedorPatrones value={false}>
        <div className="flex min-h-dvh flex-col">
          <Cabecera ruta={ruta.nombre} oscuro={oscuro} onTema={cambiarTema} />
          <Contenido ruta={ruta} completa={ruta.nombre === "inicio" || ruta.nombre === "cotizar"}>{vista}</Contenido>
          <Pie catalogo={catalogo} />
        </div>
        <Festejo />
        {toaster}
      </ProveedorPatrones>
    </ProveedorEnVivo>
  );
}

/** Las portadas ocupan todo el ancho; el resto va en una columna centrada. */
function Contenido({ ruta, completa, children }: { ruta: Ruta; completa: boolean; children: ReactNode }) {
  return (
    <main id="contenido" tabIndex={-1} className={cn("flex-1 focus:outline-none", !completa && "mx-auto w-full max-w-[1320px] px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-10")}>
      <AnimatePresence mode="wait">
        <motion.div key={[ruta.nombre, ruta.param, ruta.extra].join("/")}
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
          {children}
        </motion.div>
      </AnimatePresence>
    </main>
  );
}
