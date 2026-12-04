/* Fotos reales del sitio (Unsplash, licencia gratuita). Viven en web/public/fotos,
   en dos tamaños, para que el sitio siga funcionando sin internet. */
import { cn } from "@/lib/utils";

export const FOTOS = {
  nacional: { alt: "Camión de carga en movimiento por una carretera entre campos verdes", autor: "Artem Balashevsky", url: "https://unsplash.com/photos/ZhNYKwjRMh4" },
  express: { alt: "Repartidor en motocicleta con una caja de entrega", autor: "Maksym Tymchyk", url: "https://unsplash.com/photos/jm70AzcV5AQ" },
  internacional: { alt: "Barco de contenedores visto desde arriba", autor: "Venti Views", url: "https://unsplash.com/photos/FPKnAO-CF6M" },
  mostrador: { alt: "Persona preparando una caja para enviar sobre una mesa", autor: "Bench Accounting", url: "https://unsplash.com/photos/MGaFENpDCsw" },
  autoservicio: { alt: "Terminal de paquetes con pantalla para el cliente", autor: "David Pisnoy", url: "https://unsplash.com/photos/0nZwyizy7I4" },
  bodega: { alt: "Estantes de una bodega llenos de cajas", autor: "CHUTTERSNAP", url: "https://unsplash.com/photos/BNBA1h-NgdY" },
} as const;
export type NombreFoto = keyof typeof FOTOS;

const ruta = (n: NombreFoto, w: number) => `${import.meta.env.BASE_URL}fotos/${n}-${w}.webp`;

/** Foto que ocupa su contenedor (object-cover). `prioridad` para la primera que se ve al cargar. */
export function Foto({ nombre, className, sizes = "100vw", prioridad = false, decorativa = false }: {
  nombre: NombreFoto; className?: string; sizes?: string; prioridad?: boolean; decorativa?: boolean;
}) {
  return (
    <img src={ruta(nombre, 1600)} srcSet={`${ruta(nombre, 640)} 640w, ${ruta(nombre, 1600)} 1600w`} sizes={sizes}
      alt={decorativa ? "" : FOTOS[nombre].alt} width={1600} height={1200}
      loading={prioridad ? "eager" : "lazy"} decoding="async" fetchPriority={prioridad ? "high" : "auto"}
      className={cn("h-full w-full object-cover", className)} />
  );
}

/** Créditos de los fotógrafos (para el pie de página). */
export function CreditosFotos({ className }: { className?: string }) {
  const autores = Object.values(FOTOS);
  return (
    <p className={className}>
      Fotos de{" "}
      {autores.map((f, i) => (
        <span key={f.url}><a href={f.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-white hover:underline">{f.autor}</a>{i < autores.length - 2 ? ", " : i === autores.length - 2 ? " y " : ""}</span>
      ))}{" "}en Unsplash.
    </p>
  );
}
