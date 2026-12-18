// Dos páginas, una licencia por cliente (m-20261216-arquitectura-dos-paginas-my-carrear-y-wo, Eric 16-dic-2026).
// Cada licencia lleva «producto»: mycarrear (por defecto; todas las de hoy) o works.
// - My CarrEar: pagina:<canal> (respaldo pagina:actual) y partes pagina:<v>:<n>. Igual que antes de esta PR.
// - Works: works:<canal> y partes works:<v>:<n>, solo con licencia works y en un canal abierto a Works.
//   Nunca cae a pagina:actual ni a pagina:<canal> (condición de Versiones).
// La licencia solo lleva producto y add-ons: nada de empleador ni datos nuevos (condición de la DPO).

export type Producto = 'mycarrear' | 'works';
export const PRODUCTOS: Producto[] = ['mycarrear', 'works'];

// Works solo en Lab hasta el lanzamiento B2B (febrero). Para abrir Beta o Real se añade aquí, en su propia PR.
export const CANALES_WORKS = ['lab'];

// Agentes B2B: necesitan licencia works y un canal abierto a Works (antes SOLO_LAB).
export const AGENTES_WORKS = ['nina-business', 'marco-works'];

type KV = { get(k: string, t?: any): Promise<any> };

export function productoDe(l: { producto?: unknown } | null | undefined): Producto {
  return l && l.producto === 'works' ? 'works' : 'mycarrear';
}

export function worksAbierto(canal: string, producto: Producto) {
  return producto === 'works' && CANALES_WORKS.includes(canal);
}

export function agentePermitido(agente: string, canal: string, producto: Producto) {
  return !AGENTES_WORKS.includes(agente) || worksAbierto(canal, producto);
}

const NO_DISPONIBLE = { error: 'Esta página no está disponible en tu plan.' };

// lic: la respuesta de licencia() ya activa (con su producto). args: { parte?, producto? }.
export async function servirPagina(kv: KV, canal: string, lic: { producto?: unknown }, args: any) {
  const pedido = args?.producto === undefined || args?.producto === null ? 'mycarrear' : String(args.producto).toLowerCase();
  if (!PRODUCTOS.includes(pedido as Producto)) return { error: `Producto desconocido: ${args.producto}. Usa mycarrear o works.` };
  const works = pedido === 'works';
  if (works && !worksAbierto(canal, productoDe(lic))) return NO_DISPONIBLE;
  const pre = works ? 'works' : 'pagina';
  const man = works
    ? ((await kv.get(`works:${canal}`, 'json')) as any)
    : ((await kv.get(`pagina:${canal}`, 'json')) as any) || ((await kv.get('pagina:actual', 'json')) as any);
  if (!man || !man.version) return works ? NO_DISPONIBLE : { error: 'El código de la página no está disponible ahora mismo. Inténtalo más tarde.' };
  if (works && man.producto !== 'works') return NO_DISPONIBLE; // un manifiesto de My CarrEar nunca se sirve como Works
  const extra: Record<string, unknown> = works ? { producto: 'works' } : {};
  // Carga por partes (17-dic): los grupos (núcleo, i18n, resto) van en partes después de las de siempre.
  // Los cascarones viejos solo piden 0..partes-1 y siguen igual.
  const total = Number.isInteger(man.total) && man.total > man.partes ? man.total : man.partes;
  if (man.grupos && total > man.partes) { extra.grupos = man.grupos; extra.total = total; }
  if (args?.parte === undefined || args?.parte === null) return { version: man.version, partes: man.partes, sha: man.sha || '', ...extra };
  const n = Number(args.parte);
  if (!Number.isInteger(n) || n < 0 || n >= total) return { error: `Parte fuera de rango: ${args.parte}` };
  const texto = await kv.get(`${pre}:${man.version}:${n}`);
  if (texto === null) return { error: 'Falta una parte del código. Inténtalo más tarde.' };
  return { version: man.version, partes: man.partes, parte: n, texto, ...extra };
}
