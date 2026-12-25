// CarrEar · herramienta «mejora» (fase 2 del estado compartido, Eric 9-dic-2026).
// Estado de las mejoras de la empresa, compartido entre todas las cuentas de Claude del equipo. Vive en un solo archivo
// `mejoras.json` del repo privado carrear-estado (ESTADO_REPO). Se escribe con ESTADO_TOKEN, un token con permiso solo
// sobre ese repo que Eric pega en Cloudflare.
// - Cada escritura guarda quién la hizo (cuenta conectada) y con qué agente, si se dice.
// - Candado: una mejora la trabaja una sola cuenta a la vez (tomar/soltar; caduca a las 48 h sin renovar).
// - Atómico: cada cambio relee el archivo y lo escribe con su sha; si otra cuenta escribió en medio (409), espera un
//   poco más cada vez, con azar, y reintenta (acotado). Un 422 u otro rechazo se enseña tal cual, sin reintentar.
// - Más de 1 MB (25-dic-2026): GitHub ya no manda `content` en el GET de contents; se lee el blob del mismo sha.
// - Archivo de cerradas `mejoras-archivo.json` (contrato del Arquitecto, 25-dic): solo se consulta («ver», «listar»);
//   el conector nunca escribe en él y no deja escribir sobre una mejora archivada.
// - Sin datos sensibles (carrear-reglas §1): los textos con correos, teléfonos, IBAN, tarjetas o importes se rechazan.
// Solo el EQUIPO, en cualquier canal (el control de acceso lo hace index.ts).

export interface CompartidoEnv {
  ESTADO_TOKEN?: string; ESTADO_REPO?: string; DECISORES?: string;
}

export const ACCIONES = ['listar', 'ver', 'pedir', 'comentar', 'firmar', 'decidir', 'tomar', 'soltar', 'terminar', 'etapa'];
// Pipeline por etapas (Eric, 21-dic-2026, m-20261221-tablero-del-pipeline-por-etapas-visible-): dónde está cada cosa de
// Lab a Real, visible para todas las cuentas del equipo. «decidir aprobada» la pone en «por construir»; «terminar», en
// «probándose en Lab»; después la mueve quien lo comprueba (acción «etapa», con evidencia): Versiones con cada subida.
export const ETAPAS = ['por construir', 'probándose en Lab', 'lista para Beta', 'probándose en Beta', 'lista para Real', 'en Real'];
const plano = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export function etapaDe(x: unknown): string | null { const k = plano(String(x || '')); return ETAPAS.find((e) => plano(e) === k) || null; }
// La etapa de una mejora: la guardada, o la que se deduce de su estado (las viejas no la tienen).
export function etapaActual(m: Mejora): string | null {
  if (m.estado === 'aprobada' || m.estado === 'en construcción') return m.etapa && m.etapa !== 'por construir' ? m.etapa : 'por construir';
  if (m.estado === 'hecha') return m.etapa && m.etapa !== 'por construir' ? m.etapa : null;
  return null;
}
export const DECISIONES = ['aprobada', 'rechazada', 'aparcada'];
export const CANDADO_H = 48;
const ARCHIVO = 'mejoras.json';
const ARCHIVADAS = 'mejoras-archivo.json'; // {version:1, archivadas:{id: Mejora}, movidas:[{id, at, por}]}; solo lectura aquí
const UN_MB = 1024 * 1024;          // por encima, el GET de contents llega con content "" y encoding "none" (docs de GitHub)
export const UMBRAL_AVISO_BYTES = 900 * 1024; // a partir de aquí, cada respuesta avisa de que hay que archivar (Revisión: tras archivar queda en ~723 KB)
export const INTENTOS = 8;          // escrituras con 409: 7 cuentas firmando a la vez caben
const MAX_TEXTO = 1500;

type Evento = { at: string; cuenta: string; agente?: string; tipo: string; texto?: string };
export type Mejora = {
  id: string; titulo: string; estado: string; creada: string; por: string;
  candado: null | { cuenta: string; agente?: string; desde: string; hasta: string };
  firmas: Record<string, { ok: boolean; cuenta: string; at: string; nota?: string }>;
  historial: Evento[];
  etapa?: string; // ETAPAS; sin ella se deduce del estado (etapaActual)
};
type Doc = { version: 1; mejoras: Record<string, Mejora> };
type Archivo = { version: 1; archivadas: Record<string, Mejora>; movidas?: { id: string; at: string; por: string }[] };

// --- datos sensibles -------------------------------------------------------------------------------------------
const SENSIBLE: [RegExp, string][] = [
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, 'un correo'],
  [/\+?\d[\d .()-]{8,}\d/, 'un teléfono o número largo'],
  [/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/, 'un IBAN'],
  [/(?:€|\$|£|\bEUR\b|\bMXN\b|\bUSD\b)\s?\d|\d[\d.,]*\s?(?:€|\$|£|\bEUR\b|\bMXN\b|\bUSD\b|k€)/i, 'un importe'],
];
export function sensible(texto: string): string | null {
  for (const [re, que] of SENSIBLE) if (re.test(texto)) return que;
  return null;
}

// --- GitHub ----------------------------------------------------------------------------------------------------
// Por trozos: con `String.fromCharCode(...bytes)` el archivo grande (más de ~100 KB) revienta la pila
// («Maximum call stack size exceeded») y toda escritura falla aunque la lectura funcione (incidencia 16-dic).
const b64e = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const b64d = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

function cabeceras(env: CompartidoEnv) {
  return { Authorization: 'Bearer ' + env.ESTADO_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'carrear-conector-estado', 'X-GitHub-Api-Version': '2022-11-28' };
}
const base = (env: CompartidoEnv) => `https://api.github.com/repos/${env.ESTADO_REPO || 'carrear-team/carrear-estado'}`;
const url = (env: CompartidoEnv, ruta = ARCHIVO) => `${base(env)}/contents/${ruta}`;

// Lee un JSON del repo con su sha. Hasta 1 MB, del GET de contents. Por encima (o si `content` llega vacío o con
// encoding «none»), del blob de ESE MISMO sha (git_url, Accept raw): contenido y sha van juntos y la escritura sigue
// siendo atómica. Nunca hace JSON.parse de una cadena vacía.
async function leerJson<T>(env: CompartidoEnv, f: typeof fetch, ruta: string): Promise<{ doc: T | null; sha: string | null; size: number }> {
  const r = await f(url(env, ruta), { headers: cabeceras(env) });
  if (r.status === 404) return { doc: null, sha: null, size: 0 };
  if (!r.ok) throw new Error(`GitHub ${r.status} al leer ${ruta}`);
  const j: any = await r.json();
  const size = Number(j?.size) || 0, sha: string | null = j?.sha || null;
  let texto = typeof j?.content === 'string' && j.encoding !== 'none' ? b64d(j.content) : '';
  if (!texto.trim() || size > UN_MB) {
    if (!sha) throw new Error(`registro ilegible: ${ruta} (${size} bytes) llegó sin contenido ni sha`);
    const b = await f(j.git_url || `${base(env)}/git/blobs/${sha}`, { headers: { ...cabeceras(env), Accept: 'application/vnd.github.raw' } });
    if (!b.ok) throw new Error(`registro ilegible: ${ruta} (${size} bytes); GitHub ${b.status} al leer el blob ${sha.slice(0, 7)}`);
    texto = await b.text();
  }
  if (!texto.trim()) throw new Error(`registro ilegible: ${ruta} (${size} bytes) llegó vacío también por la API de blobs`);
  try { return { doc: JSON.parse(texto) as T, sha, size: size || new TextEncoder().encode(texto).length }; }
  catch (e: any) { throw new Error(`registro ilegible: ${ruta} (${size || new TextEncoder().encode(texto).length} bytes), JSON no válido ${dondeFalla(e)}`); }
}

// DPO (25-dic): del error de JSON.parse solo sale la posición (y línea/columna); nunca su texto, que en Workers puede
// traer un trozo del archivo.
function dondeFalla(e: any): string {
  const m = String(e?.message || '');
  const pos = m.match(/position (\d+)/), lc = m.match(/line (\d+) column (\d+)/);
  return pos ? `en la posición ${pos[1]}${lc ? ` (línea ${lc[1]}, columna ${lc[2]})` : ''}` : (lc ? `en la línea ${lc[1]}, columna ${lc[2]}` : '(posición no indicada)');
}

async function leer(env: CompartidoEnv, f: typeof fetch): Promise<{ doc: Doc; sha: string | null; size: number }> {
  const x = await leerJson<Doc>(env, f, ARCHIVO);
  if (x.doc && (typeof x.doc !== 'object' || typeof x.doc.mejoras !== 'object' || !x.doc.mejoras)) throw new Error(`registro ilegible: ${ARCHIVO} (${x.size} bytes) sin «mejoras»`);
  return { doc: x.doc || { version: 1, mejoras: {} }, sha: x.sha, size: x.size };
}

// El archivo de cerradas: si no existe, vacío. Solo lectura.
export async function leerArchivadas(env: CompartidoEnv, f: typeof fetch): Promise<Record<string, Mejora>> {
  const { doc } = await leerJson<Archivo>(env, f, ARCHIVADAS);
  const xs = doc && typeof doc === 'object' ? doc.archivadas : null;
  return xs && typeof xs === 'object' ? xs : {};
}

type Escritura = { ok: true } | { conflicto: true } | { rechazo: string };
async function escribir(env: CompartidoEnv, doc: Doc, sha: string | null, mensaje: string, f: typeof fetch): Promise<Escritura> {
  const body: any = { message: mensaje, content: b64e(JSON.stringify(doc, null, 2) + '\n') };
  if (sha) body.sha = sha;
  const r = await f(url(env), { method: 'PUT', headers: { ...cabeceras(env), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 409) return { conflicto: true }; // el sha cambió: otra cuenta escribió en medio
  if (r.ok) return { ok: true };
  // 422 (validación, sha que falta, tamaño…), 413 u otro: se enseña tal cual y no se reintenta.
  let que = '';
  try { const j: any = await r.json(); que = [j?.message, ...(Array.isArray(j?.errors) ? j.errors.map((e: any) => e?.message || e?.code) : [])].filter(Boolean).join(' · '); } catch { /* sin cuerpo JSON */ }
  return { rechazo: `GitHub ${r.status} al escribir${que ? ': ' + que.slice(0, 300) : ''}` };
}
// Espera antes del reintento n (1, 2, …): crece y lleva azar para que varias cuentas no choquen otra vez a la vez.
export const espera = (n: number, azar = Math.random()) => Math.round(Math.min(2000, 150 * 2 ** (n - 1)) * (0.75 + 0.5 * azar));
const dormirDeVerdad = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const avisoTamano = (size: number) => size > UMBRAL_AVISO_BYTES ? `\n\n⚠️ mejoras.json pesa ${Math.round(size / 1024)} KB (aviso a partir de ${UMBRAL_AVISO_BYTES / 1024} KB): pide al CTO que archive las cerradas en ${ARCHIVADAS}.` : '';

// --- reglas ----------------------------------------------------------------------------------------------------
const decisores = (env: CompartidoEnv) => String(env.DECISORES || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const candadoVivo = (m: Mejora, now: Date) => !!m.candado && Date.parse(m.candado.hasta) > now.getTime();

function resumen(m: Mejora, now: Date): string {
  const c = candadoVivo(m, now) ? ` · 🔒 ${m.candado!.cuenta}${m.candado!.agente ? ' (' + m.candado!.agente + ')' : ''} hasta ${m.candado!.hasta.slice(0, 16).replace('T', ' ')} UTC` : '';
  const fs = Object.entries(m.firmas).map(([a, x]) => `${a} ${x.ok ? '✓' : '✗'}`).join(', ');
  const e = etapaActual(m);
  return `- \`${m.id}\` · **${m.titulo}** · ${m.estado}${e ? ' · etapa: ' + e : (m.estado === 'hecha' ? ' · etapa: sin poner' : '')}${c}${fs ? ' · firmas: ' + fs : ''}`;
}
function detalle(m: Mejora, now: Date): string {
  return [resumen(m, now), `  creada ${m.creada.slice(0, 16).replace('T', ' ')} UTC por ${m.por}`, '', '| cuándo (UTC) | cuenta | agente | qué | texto |', '|---|---|---|---|---|',
    ...m.historial.map((e) => `| ${e.at.slice(0, 16).replace('T', ' ')} | ${e.cuenta} | ${e.agente || ''} | ${e.tipo} | ${(e.texto || '').replace(/\|/g, '/').replace(/\n/g, ' ')} |`)].join('\n');
}

// Aplica la acción sobre el documento. Devuelve el texto para el usuario o un error; no toca GitHub.
export function aplicar(doc: Doc, accion: string, a: any, cuenta: string, env: CompartidoEnv, now: Date): { ok?: string; error?: string; cambio?: boolean } {
  const at = now.toISOString(), agente = a?.agente ? String(a.agente).slice(0, 40) : undefined;
  const texto = a?.texto !== undefined ? String(a.texto).trim() : '';
  if (texto.length > MAX_TEXTO) return { error: `Texto demasiado largo (${texto.length} > ${MAX_TEXTO}). Pon el detalle en un documento y aquí solo el enlace.` };
  for (const t of [texto, a?.titulo ? String(a.titulo) : '']) { const s = t && sensible(t); if (s) return { error: `No guardo esto: parece que lleva ${s} (carrear-reglas §1). Quítalo o usa un ID de Personas o un enlace.` }; }

  if (accion === 'pedir') {
    const titulo = String(a?.titulo || '').trim();
    if (!titulo) return { error: 'Falta «titulo».' };
    const id = String(a?.id || `m-${at.slice(0, 10).replace(/-/g, '')}-${slug(titulo)}`);
    if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(id)) return { error: `id no válido: ${id} (minúsculas, números y guiones).` };
    if (doc.mejoras[id]) return { error: `Ya existe la mejora ${id}. Usa «comentar» o elige otro id.` };
    doc.mejoras[id] = { id, titulo, estado: 'abierta', creada: at, por: cuenta, candado: null, firmas: {}, historial: [{ at, cuenta, agente, tipo: 'pedido', texto }] };
    return { ok: `Mejora creada: ${resumen(doc.mejoras[id], now)}`, cambio: true };
  }

  const m = doc.mejoras[String(a?.id || '')];
  if (!m) return { error: `No existe la mejora «${a?.id || ''}». Usa «listar» para ver los ids.` };
  const esDecisor = decisores(env).includes(cuenta);
  const deOtro = candadoVivo(m, now) && m.candado!.cuenta !== cuenta;

  if (accion === 'ver') return { ok: detalle(m, now) };
  if (accion === 'comentar') {
    if (!texto) return { error: 'Falta «texto».' };
    m.historial.push({ at, cuenta, agente, tipo: 'comentario', texto });
    return { ok: `Comentario guardado en ${m.id}.`, cambio: true };
  }
  if (accion === 'firmar') {
    if (!agente) return { error: 'Falta «agente»: quién firma (p. ej. «Arquitecto», «Personas», «Leo»).' };
    if (typeof a?.ok !== 'boolean') return { error: 'Falta «ok»: true (firma) o false (no firma).' };
    m.firmas[agente] = { ok: a.ok, cuenta, at, nota: texto || undefined };
    m.historial.push({ at, cuenta, agente, tipo: a.ok ? 'firma ✓' : 'firma ✗', texto });
    return { ok: `Firma de ${agente} (${a.ok ? 'sí' : 'no'}) guardada en ${m.id}.`, cambio: true };
  }
  if (accion === 'decidir') {
    if (!esDecisor) return { error: 'Solo Eric decide. Deja tu recomendación con «comentar».' };
    const d = String(a?.decision || '');
    if (!DECISIONES.includes(d)) return { error: `«decision» debe ser ${DECISIONES.join(', ')}.` };
    m.estado = d; if (d === 'aprobada') m.etapa = 'por construir'; else delete m.etapa;
    m.historial.push({ at, cuenta, agente, tipo: 'decisión: ' + d, texto });
    return { ok: `Decisión guardada: ${m.id} → ${d}.`, cambio: true };
  }
  if (accion === 'tomar') {
    if (deOtro) return { error: `🔒 ${m.id} la está trabajando ${m.candado!.cuenta}${m.candado!.agente ? ' (' + m.candado!.agente + ')' : ''} hasta ${m.candado!.hasta.slice(0, 16).replace('T', ' ')} UTC. No la toques; deja un comentario o espera a que la suelte.` };
    if (['rechazada', 'aparcada', 'hecha'].includes(m.estado)) return { error: `${m.id} está ${m.estado}: no se trabaja.` };
    const renueva = candadoVivo(m, now);
    m.candado = { cuenta, agente, desde: renueva ? m.candado!.desde : at, hasta: new Date(now.getTime() + CANDADO_H * 3600e3).toISOString() };
    if (m.estado === 'aprobada') m.estado = 'en construcción';
    m.historial.push({ at, cuenta, agente, tipo: renueva ? 'candado renovado' : 'candado tomado', texto });
    return { ok: `${renueva ? 'Renovado' : 'Tomado'}: ${m.id} es tuya hasta ${m.candado.hasta.slice(0, 16).replace('T', ' ')} UTC. Suéltala al terminar o si la dejas.`, cambio: true };
  }
  if (accion === 'soltar' || accion === 'terminar') {
    if (!candadoVivo(m, now)) { if (accion === 'soltar') return { error: `${m.id} no tiene candado.` }; }
    else if (m.candado!.cuenta !== cuenta && !(accion === 'soltar' && esDecisor)) return { error: `Solo ${m.candado!.cuenta} puede ${accion === 'soltar' ? 'soltarla' : 'terminarla'}${accion === 'soltar' ? ' (o Eric)' : ''}.` };
    if (accion === 'terminar' && !texto) return { error: 'Falta «texto»: qué quedó hecho y dónde está la evidencia (commit, PR, enlace).' };
    m.candado = null;
    if (accion === 'terminar') { m.estado = 'hecha'; if (!m.etapa || m.etapa === 'por construir') m.etapa = 'probándose en Lab'; }
    m.historial.push({ at, cuenta, agente, tipo: accion === 'terminar' ? 'hecha' : 'candado soltado', texto });
    return { ok: accion === 'terminar' ? `${m.id} marcada como hecha.` : `Candado de ${m.id} soltado.`, cambio: true };
  }
  if (accion === 'etapa') {
    const e = etapaDe(a?.etapa);
    if (!e) return { error: `«etapa» debe ser una de: ${ETAPAS.join(', ')}.` };
    if (!texto) return { error: 'Falta «texto»: la evidencia del paso (PR fusionada, paquete subido, prueba hecha, versión).' };
    if (['rechazada', 'aparcada', 'abierta'].includes(m.estado)) return { error: `${m.id} está ${m.estado}: no tiene etapa hasta que Eric la apruebe.` };
    if (m.estado !== 'hecha' && e !== 'por construir') return { error: `${m.id} está ${m.estado}: termínala («terminar» con la evidencia) antes de moverla a «${e}».` };
    if (m.estado === 'hecha' && e === 'por construir') return { error: `${m.id} ya está hecha. Si hay que rehacer algo, pide una mejora nueva.` };
    const antes = etapaActual(m) || 'sin poner';
    m.etapa = e; m.historial.push({ at, cuenta, agente, tipo: `etapa: ${antes} → ${e}`, texto });
    return { ok: `${m.id}: ${antes} → ${e}.`, cambio: true };
  }
  return { error: `Acción desconocida: ${accion}. Usa ${ACCIONES.join(', ')}.` };
}

const ESCRITURAS = ACCIONES.filter((x) => x !== 'listar' && x !== 'ver');
export async function mejora(env: CompartidoEnv, args: any, cuenta: string, f: typeof fetch = fetch, now = new Date(), dormir: (ms: number) => Promise<void> = dormirDeVerdad): Promise<{ texto?: string; error?: string }> {
  const accion = String(args?.accion || 'listar').toLowerCase();
  if (!ACCIONES.includes(accion)) return { error: `Acción desconocida: ${accion}. Usa ${ACCIONES.join(', ')}.` };
  if (!env.ESTADO_TOKEN) return { error: 'Falta el token del repo carrear-estado en este Worker (ESTADO_TOKEN; lo pone Eric en Cloudflare).' };
  const escribe = ESCRITURAS.includes(accion);
  // Revisión (25-dic): si mejoras-archivo.json no se puede leer (5xx, JSON roto…), se sigue sin las archivadas y se avisa.
  let archivadas: Record<string, Mejora> | null = null, fallo = '';
  const archivo = async () => {
    if (archivadas) return archivadas;
    try { archivadas = await leerArchivadas(env, f); } catch (e: any) { fallo = String(e?.message || e); archivadas = {}; }
    return archivadas;
  };
  const avisoArchivo = () => fallo ? `\n\n⚠️ No pude leer ${ARCHIVADAS} (${fallo}): esta respuesta va sin las mejoras archivadas.` : '';
  try {
    for (let intento = 1; intento <= INTENTOS; intento++) {
      const { doc, sha, size } = await leer(env, f);
      const aviso = avisoTamano(size);
      if (accion === 'listar') {
        const filtro = args?.estado ? String(args.estado) : '';
        const fe = args?.etapa ? etapaDe(args.etapa) : null;
        if (args?.etapa && !fe) return { error: `«etapa» debe ser una de: ${ETAPAS.join(', ')}.` };
        // Las archivadas entran si se piden todas o las «hecha»; nunca duplicadas (si un id está en los dos, manda el vivo).
        const arch = (!filtro || filtro === 'hecha') ? Object.values(await archivo()).filter((m) => m && m.id && !doc.mejoras[m.id]) : [];
        const ms = [...Object.values(doc.mejoras), ...arch].filter((m) => (!filtro || m.estado === filtro) && (!fe || etapaActual(m) === fe)).sort((x, y) => y.creada.localeCompare(x.creada));
        return { texto: (ms.length ? [`# Mejoras (${ms.length})`, ...ms.map((m) => resumen(m, now) + (arch.includes(m) ? ' · 📦 archivada' : ''))].join('\n') : 'No hay mejoras' + (filtro ? ` en estado «${filtro}»` : '') + (fe ? ` en la etapa «${fe}»` : '') + '.') + aviso + avisoArchivo() };
      }
      const id = String(args?.id || '');
      if (!doc.mejoras[id] && (accion !== 'pedir' || id)) {
        const m = (await archivo())[id];
        if (m) {
          if (accion === 'ver') return { texto: `📦 archivada en ${ARCHIVADAS} (solo lectura)\n` + detalle(m, now) + aviso };
          return { error: `${id} está archivada: pide una nueva (o pídeselo al CTO). El archivo de cerradas no se toca desde aquí.` };
        }
        if (fallo && accion !== 'pedir') return { error: `«${id}» no está en mejoras.json y no pude leer ${ARCHIVADAS} (${fallo}): puede que esté archivada. Vuelve a intentarlo en un rato o pídeselo al CTO.` };
      }
      if (accion === 'pedir' && !id) {
        // id automático: tampoco puede chocar con una archivada.
        const auto = `m-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${slug(String(args?.titulo || '').trim())}`;
        if (!doc.mejoras[auto] && (await archivo())[auto]) return { error: `${auto} está archivada: pide una nueva con otro título o «id».` };
      }
      const r = aplicar(doc, accion, args, cuenta, env, now);
      if (r.error) return { error: r.error };
      if (!r.cambio || !escribe) return { texto: r.ok + aviso + avisoArchivo() };
      const w = await escribir(env, doc, sha, `${accion} ${args?.id || ''} · ${cuenta}${args?.agente ? ' (' + args.agente + ')' : ''}`.trim(), f);
      if ('ok' in w) return { texto: r.ok + aviso + avisoArchivo() };
      if ('rechazo' in w) return { error: `No se guardó nada: ${w.rechazo}.` };
      if (intento < INTENTOS) await dormir(espera(intento));
    }
    return { error: `No se guardó nada: otras cuentas escribían a la vez en carrear-estado y tras ${INTENTOS} intentos el archivo seguía cambiando. Vuelve a intentarlo en unos segundos.` };
  } catch (e: any) {
    return { error: `Registro «mejora» (carrear-estado): ${e?.message || e}.${escribe ? ' No se guardó nada.' : ''}` };
  }
}

// «estado» › liberaciones (m-20261218-estado-liberaciones-sirve-la-foto-del-9-): el embudo vivo es este registro.
// Resumen por etapa, solo lectura, sin cuentas (correos): id, título, quién la tiene (agente) y firmas.
const ESTADOS = ['abierta', 'aprobada', 'en construcción', 'aparcada'];
export async function porEtapa(env: CompartidoEnv, f: typeof fetch = fetch, now = new Date(), diasHechas = 14): Promise<string> {
  const { doc, size } = await leer(env, f);
  const ms = Object.values(doc.mejoras);
  const linea = (m: Mejora) => {
    const c = candadoVivo(m, now) ? ` · 🔒 ${m.candado!.agente || 'tomada'} hasta ${m.candado!.hasta.slice(0, 10)}` : '';
    const fs = Object.entries(m.firmas).map(([a, x]) => `${a} ${x.ok ? '✓' : '✗'}`).join(', ');
    return `- \`${m.id}\` · ${m.titulo}${c}${fs ? ' · firmas: ' + fs : ''}`;
  };
  const out: string[] = [`Registro «mejora» (carrear-estado), ${ms.length} mejoras. Detalle de cada una: «mejora» › ver.`];
  // Pipeline de Lab a Real (21-dic): lo que todo el equipo mira antes de coger o subir algo.
  const t = (m: Mejora) => [...m.historial].reverse().find((h) => /^etapa|^hecha|^decisión: aprobada/.test(h.tipo))?.at || m.creada;
  out.push('', '## Pipeline (de Lab a Real)', '', '| ' + ETAPAS.join(' | ') + ' |', '|' + ETAPAS.map(() => '---').join('|') + '|',
    '| ' + ETAPAS.map((e) => ms.filter((m) => etapaActual(m) === e && (e !== 'en Real' || Date.parse(t(m)) >= now.getTime() - diasHechas * 86400000)).length).join(' | ') + ' |');
  for (const e of ETAPAS) {
    let xs = ms.filter((m) => etapaActual(m) === e).sort((a, b) => t(a).localeCompare(t(b)));
    if (e === 'en Real') xs = xs.filter((m) => Date.parse(t(m)) >= now.getTime() - diasHechas * 86400000);
    if (xs.length) out.push('', `### ${e} (${xs.length}${e === 'en Real' ? `, últimos ${diasHechas} días` : ''})`, ...xs.map((m) => linea(m) + ` · desde ${t(m).slice(0, 10)}`));
  }
  const sinEtapa = ms.filter((m) => m.estado === 'hecha' && !etapaActual(m) && Date.parse(t(m)) >= now.getTime() - 30 * 86400000);
  if (sinEtapa.length) out.push('', `### hechas sin etapa, últimos 30 días (${sinEtapa.length}): ponles etapa con «mejora» › etapa`, ...sinEtapa.map(linea));
  out.push('', '## Por estado del registro');
  for (const e of ESTADOS) {
    const xs = ms.filter((m) => m.estado === e).sort((a, b) => a.creada.localeCompare(b.creada));
    if (xs.length) out.push('', `### ${e} (${xs.length})`, ...xs.map(linea));
  }
  const desde = now.getTime() - diasHechas * 86400000;
  const fin = (m: Mejora) => [...m.historial].reverse().find((h) => /hecha|terminar|evidencia/i.test(h.tipo))?.at || m.creada;
  const hechas = ms.filter((m) => m.estado === 'hecha');
  const recientes = hechas.filter((m) => Date.parse(fin(m)) >= desde).sort((a, b) => fin(b).localeCompare(fin(a)));
  out.push('', `### hecha (${hechas.length}; últimos ${diasHechas} días: ${recientes.length})`, ...recientes.map((m) => `- \`${m.id}\` · ${m.titulo} · ${fin(m).slice(0, 10)}`));
  const rech = ms.filter((m) => m.estado === 'rechazada').length;
  if (rech) out.push('', `Rechazadas: ${rech}.`);
  // Las archivadas (cerradas viejas) no cuentan en el pipeline; solo se dice cuántas hay. Si el archivo falla, no se para.
  try { const n = Object.keys(await leerArchivadas(env, f)).filter((id) => !doc.mejoras[id]).length; if (n) out.push('', `Archivadas en ${ARCHIVADAS}: ${n} (se ven con «mejora» › ver o listar estado «hecha»).`); } catch { /* sin archivo legible */ }
  const aviso = avisoTamano(size); if (aviso) out.push(aviso.trim());
  return out.join('\n');
}

