// Botón «Entrar» de la web (Eric, 17-dic): cada página CarrEar avisa al conector de su propio enlace al abrirse.
// Se guarda junto al correo de Google con el que entra (la misma llave que la licencia), por canal: pag:<canal>:<correo>.
// Solo el enlace (claude.ai/artifact/<id>) y la fecha: nada más. La web lo lee tras «Continuar con Google» y redirige.
type KV = { get(k: string, t?: any): Promise<any>; put(k: string, v: string, o?: any): Promise<void> };

const ENLACE = /^https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9_-]{6,80}\/?$/;
export const clavePag = (canal: string, email: string) => `pag:${canal}:${String(email || '').trim().toLowerCase()}`;

export async function guardarMiPagina(kv: KV, canal: string, email: string, args: any) {
  const url = String(args?.url || '').trim().replace(/\/$/, '');
  const producto = args?.producto === 'works' ? 'works' : 'mycarrear';
  if (!email) return { error: 'Sin cuenta.' };
  if (!ENLACE.test(url)) return { error: 'Ese enlace no es de una página de Claude (https://claude.ai/artifact/…).' };
  const prev = ((await kv.get(clavePag(canal, email), 'json')) as any) || {};
  // caduca a los 13 meses sin abrir la página (DPO 17-dic); cada apertura la renueva una vez al día como mucho
  const hoy = new Date().toISOString().slice(0, 10);
  if (prev[producto] === url && String(prev.at || '').slice(0, 10) === hoy) return { ok: true, sinCambios: true };
  await kv.put(clavePag(canal, email), JSON.stringify({ ...prev, [producto]: url, at: new Date().toISOString() }), { expirationTtl: 60 * 60 * 24 * 395 });
  return { ok: true };
}

export async function leerMiPagina(kv: KV, canal: string, email: string): Promise<{ mycarrear?: string; works?: string } | null> {
  const v = ((await kv.get(clavePag(canal, email), 'json')) as any) || null;
  if (!v) return null;
  const out: { mycarrear?: string; works?: string } = {};
  if (ENLACE.test(String(v.mycarrear || ''))) out.mycarrear = v.mycarrear;
  if (ENLACE.test(String(v.works || ''))) out.works = v.works;
  return out.mycarrear || out.works ? out : null;
}
