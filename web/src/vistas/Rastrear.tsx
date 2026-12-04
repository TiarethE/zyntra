import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";
import { ir } from "@/lib/ruta";
import { escalonado, subir } from "@/components/Comun";
import { CabeceraEnvio, LineaTiempo, Mensajes, Progreso } from "@/components/EnvioPartes";
import { Vacio } from "@/components/Ilustraciones";
import { Foto } from "@/components/Foto";
import { MapaRuta } from "@/components/Mapa";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDetalle } from "./Envio";

export function Rastrear({ guia }: { guia?: string }) {
  const [texto, setTexto] = useState(guia ?? "");
  const { d, error } = useDetalle(guia, true);
  useEffect(() => { setTexto(guia ?? ""); }, [guia]);

  return (
    <motion.div variants={escalonado} initial="oculto" animate="visible">
      <motion.section variants={subir} className="relative mb-6 overflow-hidden rounded-xl bg-noche text-white">
        <div className="absolute inset-0"><Foto nombre="nacional" prioridad decorativa sizes="(min-width: 1320px) 1320px, 100vw" /></div>
        <div className="absolute inset-0 bg-[oklch(0.18_0.04_245/0.6)]" />
        <div className="relative mx-auto flex max-w-2xl flex-col items-center px-5 py-10 text-center sm:py-14">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">¿Dónde va mi paquete?</h1>
          <p className="mt-2 text-white/80">Escriba su número de guía. La página se actualiza sola cuando su paquete avanza.</p>
          <form className="mt-6 flex w-full gap-2" role="search"
            onSubmit={(e) => { e.preventDefault(); const g = texto.trim().toUpperCase(); if (g) ir(`#/rastrear/${g}`); }}>
            <label className="relative flex-1">
              <span className="sr-only">Número de guía</span>
              <Search className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="ZYN-00000000" autoComplete="off" spellCheck={false}
                className="guia h-14 w-full rounded-xl border-0 bg-card pr-4 pl-12 text-lg text-foreground shadow-xl placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-accent/60 focus-visible:outline-none" />
            </label>
            <Button type="submit" variant="accent" className="h-14 rounded-xl px-6 text-base">Rastrear</Button>
          </form>
          <p className="mt-4 text-sm text-white/70">El número de guía viene en el recibo y en el correo de confirmación.</p>
        </div>
      </motion.section>

      <AnimatePresence mode="wait">
        {guia && (
          <motion.div key={guia} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid grid-cols-1 gap-6">
            {error ? <Card><Vacio texto={error} /></Card>
              : !d ? <Skeleton className="h-96" />
              : (<>
                <Card>
                  <CabeceraEnvio d={d} />
                  <div className="px-5 py-4"><div className="overflow-hidden rounded-xl border"><MapaRuta envio={d} /></div></div>
                  <Progreso d={d} />
                </Card>
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                  <Card><CardHeader><CardTitle>Historial</CardTitle></CardHeader><CardContent><LineaTiempo d={d} /></CardContent></Card>
                  <Card><CardHeader><CardTitle>Avisos que recibió</CardTitle></CardHeader><CardContent><Mensajes d={d} /></CardContent></Card>
                </div>
              </>)}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
