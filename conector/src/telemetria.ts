// CarrEar · telemetría mínima de probadores (m-20261215-telemetria-minima-de-probadores-que-agen; Eric 15-dic, firma DPO propia).
// Para el embudo de la Mesa de Pruebas (alta → instalación → agentes en marcha → uso día 7/14) sin entrar en la cuenta.
// Qué se guarda: por canal, día y HUELLA del correo (SHA-256 recortado, nunca el correo), qué herramientas de arranque
// se llamaron («licencia», «instrucciones») y qué agentes se cargaron. Nada del contenido, ni pasos, ni textos.
// Clave «tel:<canal>:<AAAA-MM-DD>:<huella>» → {"l":1,"a":["claire","leo"]}; caduca sola a los 365 días.
// No anota el canal lab ni las cuentas del EQUIPO (no son probadores). Nunca rompe la llamada: cualquier error se ignora.
// Escrituras acotadas: como mucho una por cuenta, día y agente nuevo (KV del plan gratis: 1.000 escrituras al día).

type KV = { get(k: string, t?: any): Promise<any>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>; list?: (o: any) => Promise<any> };

export const TEL_TTL_S = 365 * 86400;
export const AGENTES_TEL = ['claire', 'leo', 'helena', 'nina', 'marco', 'maya', 'nina-business', 'marco-works', 'reglas', 'instalador'];

export async function huellaTel(email: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(email || '').trim().toLowerCase()));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function anotarUso(kv: KV, canal: string, email: string, herramienta: 'licencia' | 'instrucciones', agente?: unknown, equipo = false, now = new Date()): Promise<boolean> {
  try {
    if (canal === 'lab' || equipo || !email) return false;
    const ag = typeof agente === 'string' && AGENTES_TEL.includes(agente) ? agente : null;
    if (herramienta === 'instrucciones' && !ag) return false;
    const clave = `tel:${canal}:${now.toISOString().slice(0, 10)}:${await huellaTel(email)}`;
    const v = ((await kv.get(clave, 'json')) as { l?: number; a?: string[] } | null) || {};
    const a = Array.isArray(v.a) ? v.a : [];
    const nuevo = { l: herramienta === 'licencia' ? 1 : (v.l || 0), a: ag && !a.includes(ag) ? [...a, ag] : a };
    if (nuevo.l === (v.l || 0) && nuevo.a.length === a.length && Object.keys(v).length) return false; // nada nuevo: no escribe
    await kv.put(clave, JSON.stringify(nuevo), { expirationTtl: TEL_TTL_S });
    return true;
  } catch { return false; }
}

// Agregado para el equipo («estado» › uso): por día, cuántas cuentas distintas y cuántas cargaron cada agente; nunca huellas.
export async function resumenUso(kv: KV, canal: string, dias = 14, now = new Date()): Promise<string> {
  if (!kv.list) return '_Este KV no permite listar._';
  const desde = new Date(now.getTime() - (dias - 1) * 86400000).toISOString().slice(0, 10);
  const prefijo = `tel:${canal}:`;
  const porDia = new Map<string, { cuentas: number; arrancan: number; ag: Record<string, number> }>();
  const activas = new Set<string>();
  let cursor: string | undefined;
  do {
    const pag: any = await kv.list({ prefix: prefijo, cursor });
    for (const k of pag.keys || []) {
      const [dia, h] = String(k.name).slice(prefijo.length).split(':');
      if (!dia || !h || dia < desde) continue;
      const v = ((await kv.get(k.name, 'json')) as { l?: number; a?: string[] } | null) || {};
      const d = porDia.get(dia) || { cuentas: 0, arrancan: 0, ag: {} };
      d.cuentas++; if ((v.a || []).length) d.arrancan++;
      for (const a of v.a || []) d.ag[a] = (d.ag[a] || 0) + 1;
      porDia.set(dia, d); activas.add(h);
    }
    cursor = pag.list_complete ? undefined : pag.cursor;
  } while (cursor);
  if (!porDia.size) return `Sin uso anotado en el canal ${canal} en los últimos ${dias} días.`;
  const filas = [...porDia.entries()].sort((x, y) => y[0].localeCompare(x[0])).map(([dia, d]) =>
    `| ${dia} | ${d.cuentas} | ${d.arrancan} | ${Object.entries(d.ag).sort((x, y) => y[1] - x[1]).map(([a, n]) => `${a} ${n}`).join(', ') || '—'} |`);
  return [`Canal ${canal}, últimos ${dias} días: ${activas.size} cuenta(s) distintas con uso (sin el equipo). Solo recuentos; nunca correos ni huellas.`, '',
    '| día | cuentas | con algún agente | agentes cargados (cuentas) |', '|---|---|---|---|', ...filas].join('\n');
}
