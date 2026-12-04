export class ErrorApi extends Error {
  constructor(message: string, public status: number) { super(message); }
}

let token: string | null = null;
/** Token de la sesión del personal; se manda en cada petición mientras exista. */
export const usarToken = (t: string | null) => { token = t; };
export const tokenActual = () => token;

export async function api<T>(ruta: string, opciones: { method?: string; body?: unknown } = {}): Promise<T> {
  const resp = await fetch(ruta, {
    method: opciones.method ?? "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
  });
  const datos = resp.status === 204 ? {} : await resp.json().catch(() => ({}));
  if (resp.status === 401 && token) window.dispatchEvent(new Event("zyntra:sesion-vencida"));
  if (!resp.ok) throw new ErrorApi(datos.error || datos.detail?.[0]?.msg || `Error ${resp.status}`, resp.status);
  return datos as T;
}
