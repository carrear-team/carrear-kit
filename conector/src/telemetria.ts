// CarrEar · telemetría mínima de probadores (m-20261215-telemetria-minima-de-probadores-que-agen; Eric 15-dic, firma DPO propia).
// Para el embudo de la Mesa de Pruebas (alta → instalación → agentes en marcha → uso día 7/14) sin entrar en la cuenta.
// Qué se guarda: por canal, día y HUELLA del correo (SHA-256 recortado; dato personal seudonimizado, nunca el correo),
// si se comprobó la licencia y qué agentes se cargaron. Nada del contenido, ni pasos, ni textos.
// Clave «tel:<canal>:<AAAA-MM-DD>:<huella>», valor "1" y los datos en metadata {"l":1,"a":["claire"]}; caduca a los 365 días.
// No anota el canal lab, las cuentas del EQUIPO ni a quien se opuso («tel:no:<huella>», scripts/telemetria-oposicion.mjs).
// Cupo: como mucho TEL_MAX_DIA anotaciones (2 escrituras cada una: dato y cupo) por canal y día (el KV gratis da 1.000 escrituras al día para todo:
// OAuth, caché y correos). Al llegar, deja de anotar ese día. Nunca rompe la llamada: cualquier error se ignora.
// index.ts la llama con ctx.waitUntil: no añade espera a «licencia» ni a «instrucciones».

type KV = {
  get(k: string, t?: any): Promise<any>;
  getWithMetadata?: (k: string, t?: any) => Promise<{ value: any; metadata: any }>;
  put(k: string, v: string, o?: { expirationTtl?: number; metadata?: any }): Promise<void>;
  list?: (o: any) => Promise<any>;
};

export const TEL_TTL_S = 365 * 86400;
export const TEL_MAX_DIA = 100;
export const AGENTES_TEL = ['claire', 'leo', 'helena', 'nina', 'marco', 'maya', 'nina-business', 'marco-works', 'reglas', 'instalador'];

export async function huellaTel(email: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(email || '').trim().toLowerCase()));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function leerMeta(kv: KV, clave: string): Promise<{ l?: number; a?: string[] } | null> {
  if (kv.getWithMetadata) { const r = await kv.getWithMetadata(clave); return r && r.value !== null ? (r.metadata || {}) : null; }
  const v = await kv.get(clave, 'json'); return v; // pruebas antiguas: datos en el valor
}

export async function anotarUso(kv: KV, canal: string, email: string, herramienta: 'licencia' | 'instrucciones', agente?: unknown, equipo = false, now = new Date()): Promise<boolean> {
  try {
    if (canal === 'lab' || equipo || !email) return false;
    const ag = typeof agente === 'string' && AGENTES_TEL.includes(agente) ? agente : null;
    if (herramienta === 'instrucciones' && !ag) return false;
    const h = await huellaTel(email);
    if (await kv.get('tel:no:' + h)) return false; // se opuso (art. 21 RGPD)
    const dia = now.toISOString().slice(0, 10);
    const clave = `tel:${canal}:${dia}:${h}`;
    const prev = await leerMeta(kv, clave);
    const a = prev && Array.isArray(prev.a) ? prev.a : [];
    const nuevo = { l: herramienta === 'licencia' ? 1 : (prev?.l || 0), a: ag && !a.includes(ag) ? [...a, ag] : a };
    if (prev && nuevo.l === (prev.l || 0) && nuevo.a.length === a.length) return false; // nada nuevo: no escribe
    const cupo = `tel:cupo:${canal}:${dia}`;
    const usadas = Number(await kv.get(cupo)) || 0;
    if (usadas >= TEL_MAX_DIA) return false;
    await kv.put(clave, '1', { expirationTtl: TEL_TTL_S, metadata: nuevo });
    await kv.put(cupo, String(usadas + 1), { expirationTtl: 2 * 86400 });
    return true;
  } catch { return false; }
}

// Agregado para el equipo («estado» › uso): por día, cuántas cuentas distintas y cuántas cargaron cada agente; nunca huellas.
// Un listado por día (prefijo «tel:<canal>:<día>:») y los datos de la metadata: sin lecturas por clave.
export async function resumenUso(kv: KV, canal: string, dias = 14, now = new Date()): Promise<string> {
  if (!kv.list) return '_Este KV no permite listar._';
  const filas: string[] = []; const activas = new Set<string>(); let topes = 0;
  for (let i = 0; i < dias; i++) {
    const dia = new Date(now.getTime() - i * 86400000).toISOString().slice(0, 10);
    const prefijo = `tel:${canal}:${dia}:`;
    let cuentas = 0, arrancan = 0; const ag: Record<string, number> = {}; let cursor: string | undefined;
    do {
      const pag: any = await kv.list({ prefix: prefijo, cursor });
      for (const k of pag.keys || []) {
        const m = (k.metadata || {}) as { a?: string[] };
        cuentas++; activas.add(String(k.name).slice(prefijo.length));
        if ((m.a || []).length) arrancan++;
        for (const a of m.a || []) ag[a] = (ag[a] || 0) + 1;
      }
      cursor = pag.list_complete ? undefined : pag.cursor;
    } while (cursor);
    if (Number(await kv.get(`tel:cupo:${canal}:${dia}`)) >= TEL_MAX_DIA) topes++;
    if (cuentas) filas.push(`| ${dia} | ${cuentas} | ${arrancan} | ${Object.entries(ag).sort((x, y) => y[1] - x[1]).map(([a, n]) => `${a} ${n}`).join(', ') || '—'} |`);
  }
  if (!filas.length) return `Sin uso anotado en el canal ${canal} en los últimos ${dias} días.`;
  return [`Canal ${canal}, últimos ${dias} días: ${activas.size} cuenta(s) distintas con uso (sin el equipo ni quien se opuso). Solo recuentos; nunca correos ni huellas.` +
    (topes ? ` Ojo: ${topes} día(s) llegaron al cupo de ${TEL_MAX_DIA} escrituras y dejaron de anotar.` : ''), '',
    '| día | cuentas | con algún agente | agentes cargados (cuentas) |', '|---|---|---|---|', ...filas].join('\n');
}
