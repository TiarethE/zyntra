export type TipoEnvio = "nacional" | "express" | "internacional";
export type Estado =
  | "Registrado" | "En tránsito" | "Retenido en aduana" | "En reparto" | "Entregado" | "Cancelado";

export interface Catalogo {
  moneda: string;
  sucursales: { id: number; nombre: string; ciudad: string; direccion: string }[];
  tipos: { id: TipoEnvio; fija: string; por_kg: string; tasa_seguro: string; recargo_fragil: string }[];
  estados: Estado[];
  restringidos: { nombre: string; motivo: string }[];
  limites: { peso_kg: string; lado_cm: string };
  tamanos: Tamano[];
}

export type Tamano = "sobre" | "pequeno" | "mediano" | "grande";

export interface Perfil {
  nombre: string;
  email: string;
  rol: "administrador" | "empleado de sucursal" | string;
  sucursal: { id: number; nombre: string };
}

/** Resultado del escáner de ingreso a bodega. */
export interface Inspeccion {
  id: string;
  aprobada: boolean;
  contenido: string;
  peso_kg: string; alto_cm: string; ancho_cm: string; largo_cm: string;
  peso_volumetrico_kg: string; peso_facturable_kg: string;
  hallazgos: { articulo: string; origen: "declaración" | "rayos X" | "límites" | string; detalle: string }[];
  hora: string;
}

export interface Resumen {
  guia: string;
  tipo: TipoEnvio;
  estado: Estado;
  cliente_nombre: string;
  origen: string;
  destino: string;
  pais_destino: string;
  total: string;
  ultimo_movimiento: string;
  simulando: boolean;
}

export interface Costo {
  moneda: string;
  peso_facturable_kg: string;
  desglose: { concepto: string; monto: string }[];
  total: string;
}

export interface Detalle extends Resumen {
  cliente: { nombre: string; email: string; telefono: string };
  sucursal_origen: string;
  asegurado: boolean;
  poliza: string | null;
  paquetes: {
    contenido: string; peso_kg: string; medidas: string; peso_facturable_kg: string;
    valor_declarado: string; fragil: boolean;
  }[];
  costo: Costo;
  rastreo: { hora: string; estado: Estado; descripcion: string; lugar: string | null; responsable: string | null }[];
  siguientes: Estado[];
  notificaciones: string[];
  canal: "mostrador" | "autoservicio";
  atendido_por: string | null;
  escaneos: Inspeccion[];
}

export interface Sistema {
  estadisticas: {
    entregados: number; reintentos: number; en_cola_fallidos: number; rechazados_por_circuito: number;
    latencia_promedio_ms: number | null; latencia_p95_ms: number | null; latencia_max_ms: number | null;
    [k: string]: unknown;
  };
  salud: {
    estado: "ok" | "degradado" | string;
    suscriptores: Record<string, { circuito: "cerrado" | "abierto" | "semiabierto" | string; fallos_seguidos: number; aperturas: number }>;
  };
  sms_caido: boolean;
  pantallas: number;
  fallidos: { guia: string; suscriptor: string; estado: Estado; intentos: number; motivo: string; hora: string }[];
}

export interface EventoVivo {
  guia: string;
  anterior: Estado;
  nuevo: Estado;
  descripcion: string;
  hora: string;
}
