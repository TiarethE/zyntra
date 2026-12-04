import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, CheckCircle2, Mail, MessageSquare, MonitorSmartphone, RefreshCw, Radio, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useEventos, useReloj } from "@/lib/envivo";
import { haceCuanto } from "@/lib/formato";
import type { Sistema as TSistema } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { useSesion } from "@/lib/sesion";
import { Contador, Encabezado, Explica, Patron } from "@/components/Comun";
import { Vacio } from "@/components/Ilustraciones";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

const ICONO: Record<string, typeof Mail> = {
  "notificador correo": Mail, "notificador SMS": MessageSquare, "panel de rastreo": MonitorSmartphone, "transmisor en vivo": Radio,
};
const icono = (n: string) => ICONO[n] ?? Object.entries(ICONO).find(([k]) => n.toLowerCase().includes(k.split(" ").pop()!.toLowerCase()))?.[1] ?? Radio;

/**
 * Diagrama del bus de eventos: cada cambio de estado viaja del bus a cada
 * suscriptor. Un suscriptor caído se ve en rojo y su paquete rebota.
 */
function DiagramaBus({ s, pulsos }: { s: TSistema; pulsos: number[] }) {
  const quieto = useReducedMotion();
  const subs = Object.entries(s.salud.suscriptores);
  const alto = Math.max(240, subs.length * 64 + 32);
  const y = (i: number) => 32 + i * ((alto - 64) / Math.max(1, subs.length - 1));
  return (
    <svg viewBox={`0 0 620 ${alto}`} className="h-auto w-full" role="img" aria-label="Diagrama del bus de eventos y sus suscriptores">
      {/* Bus */}
      <g>
        <rect x="20" y={alto / 2 - 44} width="150" height="88" rx="16" fill="var(--noche)" />
        <text x="95" y={alto / 2 - 8} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">Bus de eventos</text>
        <text x="95" y={alto / 2 + 14} textAnchor="middle" fontSize="11" fontFamily="ui-monospace, monospace" fill="var(--turquesa)">BusEventos</text>
      </g>
      {subs.map(([nombre, x], i) => {
        const yy = y(i);
        // El SMS se ve caído desde el primer fallo, aunque el circuito aún no se abra.
        const caido = x.circuito !== "cerrado" || (s.sms_caido && /sms/i.test(nombre));
        const d = `M170 ${alto / 2} C 280 ${alto / 2}, 300 ${yy}, 400 ${yy}`;
        const color = caido ? "var(--destructive)" : "var(--primary)";
        return (
          <g key={nombre}>
            <path d={d} fill="none" stroke={color} strokeWidth="2" strokeDasharray={caido ? "4 6" : undefined} opacity={caido ? 0.7 : 0.45} />
            {!quieto && pulsos.map((p) => (
              <motion.circle key={p} r="6" fill={caido ? "var(--destructive)" : "var(--accent)"}
                style={{ offsetPath: `path('${d}')` }}
                initial={{ offsetDistance: "0%", opacity: 1 }}
                animate={caido ? { offsetDistance: ["0%", "88%", "70%"], opacity: [1, 1, 0] } : { offsetDistance: "100%", opacity: [1, 1, 0] }}
                transition={{ duration: caido ? 1.1 : 0.9, ease: "easeInOut" }} />
            ))}
            <g transform={`translate(400 ${yy - 24})`}>
              <rect width="200" height="48" rx="12" fill={caido ? "color-mix(in oklch, var(--destructive) 12%, var(--card))" : "var(--card)"} stroke={color} strokeWidth="1.5" />
              <text x="44" y="21" fontSize="13" fontWeight="700" fill="var(--foreground)">{nombre}</text>
              <text x="44" y="37" fontSize="11" fill={caido ? "var(--destructive)" : "var(--muted-foreground)"}>circuito {x.circuito}</text>
              <circle cx="22" cy="24" r="12" fill={caido ? "var(--destructive)" : "var(--ok)"} opacity=".18" />
              <circle cx="22" cy="24" r="5" fill={caido ? "var(--destructive)" : "var(--ok)"} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

interface EntradaBitacora { hora: string; usuario: string; accion: string; detalle: string; ip: string; exito: boolean }

/** Bitácora de seguridad: quién entró, quién fue rechazado y qué hizo cada usuario. Solo administrador. */
function Bitacora() {
  const [lista, setLista] = useState<EntradaBitacora[] | null>(null);
  useEffect(() => {
    const cargar = () => api<EntradaBitacora[]>("/api/bitacora").then(setLista).catch(() => setLista([]));
    cargar(); const t = setInterval(cargar, 3000); return () => clearInterval(t);
  }, []);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" aria-hidden="true" />Bitácora de seguridad</CardTitle>
        <span className="text-sm text-muted-foreground">Inicios de sesión, accesos denegados y acciones de cada usuario</span>
      </CardHeader>
      <CardContent>
        {!lista ? <Skeleton className="h-24" /> : lista.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground"><tr className="border-b">
                <th className="py-2 pr-3 font-medium">Hora</th><th className="py-2 pr-3 font-medium">Usuario</th><th className="py-2 pr-3 font-medium">Acción</th>
                <th className="py-2 pr-3 font-medium">Detalle</th><th className="py-2 font-medium">Resultado</th></tr></thead>
              <tbody>
                {lista.slice(0, 12).map((e, i) => (
                  <tr key={e.hora + e.accion + i} className="border-b last:border-0">
                    <td className="num py-2 pr-3 whitespace-nowrap">{new Date(e.hora).toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                    <td className="py-2 pr-3">{e.usuario}</td>
                    <td className="py-2 pr-3">{e.accion}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{e.detalle}</td>
                    <td className="py-2"><span className={cn("rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold", e.exito ? "bg-ok-suave text-ok" : "bg-destructive/12 text-destructive")}>{e.exito ? "Permitido" : "Rechazado"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Vacio texto="Aún no hay movimientos." className="py-4" />}
      </CardContent>
    </Card>
  );
}

export function Sistema() {
  const { perfil } = useSesion();
  const esAdmin = perfil?.rol === "administrador";
  const [s, setS] = useState<TSistema | null>(null);
  const [actualizado, setActualizado] = useState<number | null>(null);
  const [errorRed, setErrorRed] = useState(false);
  const [pulsos, setPulsos] = useState<number[]>([]);
  const ahora = useReloj(1000);
  const id = useRef(0);

  const cargar = useCallback(() => api<TSistema>("/api/sistema")
    .then((x) => { setS(x); setActualizado(Date.now()); setErrorRed(false); })
    .catch(() => setErrorRed(true)), []);
  useEffect(() => { cargar(); const t = setInterval(cargar, 1500); return () => clearInterval(t); }, [cargar]);
  useEventos(() => {
    const p = ++id.current;
    setPulsos((x) => [...x, p]);
    setTimeout(() => setPulsos((x) => x.filter((q) => q !== p)), 1400);
  });

  if (!s) return <div className="grid grid-cols-1 gap-6"><Skeleton className="h-28" /><Skeleton className="h-72" /></div>;
  const st = s.estadisticas, ok = s.salud.estado === "ok";
  const viejo = actualizado ? ahora - actualizado > 5000 : true;
  const ms = (v: number | null) => (v === null ? null : v);
  const metricas: { etq: string; valor: number | null; sufijo?: string; vacio?: string }[] = [
    { etq: "Avisos entregados", valor: st.entregados },
    { etq: "Reintentos", valor: st.reintentos },
    { etq: "En cola de fallidos", valor: st.en_cola_fallidos },
    { etq: "Rechazados por circuito", valor: st.rechazados_por_circuito },
    { etq: "Latencia promedio", valor: ms(st.latencia_promedio_ms), sufijo: " ms", vacio: "Sin datos: mueva un envío" },
    { etq: "Latencia p95", valor: ms(st.latencia_p95_ms), sufijo: " ms", vacio: "Sin datos: mueva un envío" },
    { etq: "Latencia máxima", valor: ms(st.latencia_max_ms), sufijo: " ms", vacio: "Sin datos: mueva un envío" },
    { etq: "Pantallas conectadas", valor: s.pantallas },
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      <Encabezado titulo="Sistema" descripcion="Salud del bus de eventos que entrega los avisos en tiempo real.">
        <div className="flex flex-col items-end gap-1">
          <Patron nombre="Observer + Circuit breaker" />
          <span role="status" className={cn("text-sm", viejo || errorRed ? "font-semibold text-alerta" : "text-muted-foreground")}>
            {errorRed ? "Sin respuesta del servidor · " : ""}Actualizado {actualizado ? haceCuanto(ahora - actualizado) : "—"}
          </span>
        </div>
      </Encabezado>

      <Card className={cn("overflow-hidden transition-colors", !ok && "border-destructive/50")}>
        <div className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <AnimatePresence mode="wait">
              <motion.div key={String(ok)} initial={{ scale: 0.5, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 18 }}
                className={cn("grid size-14 shrink-0 place-items-center rounded-full", ok ? "bg-ok-suave text-ok" : "bg-destructive/12 text-destructive")}>
                {ok ? <CheckCircle2 className="size-8" /> : <AlertTriangle className="size-8" />}
              </motion.div>
            </AnimatePresence>
            <div>
              <strong className="block text-xl">{ok ? "Todo funciona" : "Servicio degradado"}</strong>
              <span className="text-muted-foreground">{ok ? "Todos los suscriptores responden. Los avisos se entregan al momento."
                : "Un servicio no responde. Su circuito está abierto y sus avisos esperan en la cola de fallidos; los demás siguen funcionando."}</span>
            </div>
          </div>
          <label className="flex shrink-0 cursor-pointer items-center gap-3 rounded-xl border bg-muted/40 p-3">
            <span>
              <strong className="block text-sm">Simular caída del SMS</strong>
              <span className={cn("text-sm font-semibold", s.sms_caido ? "text-destructive" : "text-ok")}>{s.sms_caido ? "SMS caído" : "SMS en línea"}</span>
            </span>
            <Switch checked={s.sms_caido} aria-label="Simular caída del SMS" className="data-[state=checked]:bg-destructive"
              onCheckedChange={async (v) => { setS(await api<TSistema>("/api/sistema/sms", { method: "POST", body: { caido: v } })); setActualizado(Date.now()); }} />
          </label>
        </div>
        <p className="border-t bg-muted/30 px-5 py-3 text-sm text-muted-foreground">
          Apague el SMS y mueva un envío: verá los reintentos, la cola de fallidos y cómo se abre el circuito tras 5 fallos seguidos, sin que el correo ni esta pantalla dejen de funcionar.
        </p>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recorrido de cada aviso</CardTitle></CardHeader>
        <CardContent>
          <DiagramaBus s={s} pulsos={pulsos} />
          <Explica>Circuito <b>cerrado</b>: se le llama normal. <b>Abierto</b>: tras 5 fallos seguidos no se le llama por 15 s. <b>Semiabierto</b>: se prueba una llamada.</Explica>
        </CardContent>
      </Card>

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metricas.map((m) => (
          <li key={m.etq}>
            <Card className="h-full p-4">
              <div className="text-sm font-medium text-muted-foreground">{m.etq}</div>
              {m.valor === null
                ? <div className="mt-1.5 text-sm text-muted-foreground">{m.vacio}</div>
                : <div className="mt-1 text-2xl font-bold"><Contador valor={m.valor} formato={(n) => Math.round(n).toLocaleString("es-HN") + (m.sufijo ?? "")} /></div>}
            </Card>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Avisos fallidos</CardTitle>
            <Button variant="outline" size="sm" disabled={!st.en_cola_fallidos} onClick={async () => {
              const r = await api<TSistema & { reprocesados: number }>("/api/sistema/reprocesar", { method: "POST" });
              toast.success("Cola de fallidos reprocesada", { description: `${r.reprocesados} aviso(s) entregado(s).` });
              cargar();
            }}><RefreshCw aria-hidden="true" />Reprocesar</Button>
          </CardHeader>
          <CardContent>
            {s.fallidos.length ? (
              <ul className="flex flex-col gap-2">
                <AnimatePresence initial={false}>
                  {[...s.fallidos].reverse().map((f) => (
                    <motion.li key={f.guia + f.hora + f.suscriptor + f.estado} layout initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }}
                      className="flex items-start justify-between gap-3 rounded-lg border-l-4 border-destructive bg-destructive/6 p-3">
                      <div className="min-w-0">
                        <div className="guia">{f.guia} <span className="font-normal text-muted-foreground">· {f.estado}</span></div>
                        <div className="text-sm">{f.suscriptor}</div>
                        <div className="truncate text-sm text-muted-foreground">{f.motivo}</div>
                      </div>
                      <span className="num shrink-0 text-sm font-semibold">{f.intentos} intentos</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : <Vacio texto="No hay avisos fallidos." className="py-4" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Suscriptores del bus</CardTitle></CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {Object.entries(s.salud.suscriptores).map(([n, x]) => {
                const Icono = icono(n);
                const caido = x.circuito !== "cerrado";
                return (
                  <li key={n} className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
                    <Icono className={cn("size-5 shrink-0", caido ? "text-destructive" : "text-primary")} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{n}</div>
                      <div className="text-sm text-muted-foreground">{x.fallos_seguidos} fallos seguidos · {x.aperturas} aperturas</div>
                    </div>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold",
                      x.circuito === "cerrado" ? "bg-ok-suave text-ok" : x.circuito === "abierto" ? "bg-destructive/12 text-destructive" : "bg-alerta-suave text-alerta")}>{x.circuito}</span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
      {esAdmin && <Bitacora />}
    </div>
  );
}
