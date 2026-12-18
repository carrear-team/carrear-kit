// CarrEar · herramienta «estado» (fase 1 del estado compartido, Eric 8-dic-2026). SOLO LECTURA.
// Lee de carrear-fuente (main) con el GITHUB_TOKEN de solo lectura del Worker un resumen de
// salida/huellas.json y, si existe, VERSIONES.md; más la versión publicada en beta y real (KV, reusa versiones.ts).
// Solo para correos del EQUIPO, en cualquier canal (lab, beta y real; 9-dic-2026: depende solo de EQUIPO). El control de acceso lo hace index.ts.
// Caché de 60 s en el KV (clave «estado:cache:<canal>:<que>»: lab, beta y real comparten el KV). Nunca escribe en GitHub.
import { leerPublicada } from './versiones.ts'; // con extensión: así lo importan también las pruebas de node
import { porEtapa } from './compartido.ts';
import { resumenUso } from './telemetria.ts';

export interface EstadoEnv {
  OAUTH_KV: { get(k: string, t?: any): Promise<any>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void> };
  GITHUB_TOKEN?: string; FUENTE_REPO?: string; FUENTE_RAMA?: string;
  ESTADO_TOKEN?: string; ESTADO_REPO?: string; // registro «mejora» (carrear-estado): de ahí salen las liberaciones (18-dic)
}

export const QUE = ['liberaciones', 'versiones', 'todo', 'uso'];
export const CACHE_S = 60;

// Lee un archivo de la fuente. null = no existe (404); lanza si GitHub falla.
async function archivo(env: EstadoEnv, ruta: string, f: typeof fetch): Promise<string | null> {
  const repo = env.FUENTE_REPO || 'carrear-team/carrear-fuente', rama = env.FUENTE_RAMA || 'main';
  const r = await f(`https://api.github.com/repos/${repo}/contents/${ruta}?ref=${encodeURIComponent(rama)}`, {
    headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github.raw', 'User-Agent': 'carrear-conector-estado', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status} en ${ruta}`);
  return await r.text();
}

function resumenHuellas(txt: string | null): string {
  if (txt === null) return '_No existe `salida/huellas.json` en main._';
  try {
    const h = JSON.parse(txt) as Record<string, string>;
    const filas = Object.keys(h).sort().map((a) => `| ${a} | \`${String(h[a]).slice(0, 12)}\` |`);
    return [`${filas.length} agentes con huella (sha256 del método generado; las 12 primeras cifras):`, '', '| agente | huella |', '|---|---|', ...filas].join('\n');
  } catch { return '_`salida/huellas.json` no es un JSON válido._'; }
}

function lineaVersion(canal: string, pub: any): string {
  if (!pub || !pub.version) return `- **${canal}**: sin versión publicada en el KV (los clientes reciben la versión por defecto 0.2).`;
  const para = !pub.para || pub.para === 'todos' ? 'todos' : Array.isArray(pub.para) ? `${pub.para.length} cuenta(s) concretas` : String(pub.para);
  return `- **${canal}**: versión **${pub.version}**` + (pub.publicada ? ` publicada el ${pub.publicada}` : '') + ` · para: ${para}` +
    (pub.porDefecto ? ` · por defecto: ${pub.porDefecto}` : '') + (pub.plazoDias !== undefined ? ` · plazo ${pub.plazoDias} días` : '') + '.';
}

// Versión vigente de las reglas comunes (m-20261217-candado-despliegue-y-recarga-reglas): un chat que cargó una copia
// más vieja (o hace más de un día) las recarga con «empresa» antes de actuar (carrear-reglas §0).
export function versionReglas(txt: string | null): string {
  const m = txt && /^# Reglas comunes de CarrEar · (v[\d.]+)(?: \(([^)]+)\))?/m.exec(txt);
  if (!m) return '- **Reglas comunes**: no pude leer su versión en `empresa/carrear-reglas/SKILL.md`.';
  return `- **Reglas comunes vigentes: ${m[1]}${m[2] ? ' (' + m[2] + ')' : ''}.** Si tu copia en este chat es más vieja o la cargaste hace más de un día, recarga «reglas» y tu método con «empresa» antes de actuar (carrear-reglas §0).`;
}

export async function leerEstado(env: EstadoEnv, args: any, canal: string, version: string, f: typeof fetch = fetch, now = new Date()): Promise<{ texto?: string; error?: string }> {
  const que = String(args?.que || 'todo').toLowerCase();
  if (!QUE.includes(que)) return { error: `«que» desconocido: ${que}. Usa liberaciones, versiones, uso o todo.` };
  const clave = `estado:cache:${canal}:${que}`;
  try {
    const c = (await env.OAUTH_KV.get(clave, 'json')) as any;
    if (c && c.texto && Date.parse(c.at) + CACHE_S * 1000 > now.getTime()) return { texto: c.texto };
  } catch {}
  if (!env.GITHUB_TOKEN) return { error: 'Falta el token de GitHub de solo lectura en este Worker (GITHUB_TOKEN; lo pone Eric en Cloudflare).' };

  let sinCache = false; // si el registro falló, no se guarda el aviso de error 60 s
  const partes: string[] = [`# Estado de CarrEar Works (solo lectura)`, `Leído ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC de carrear-fuente (main) y del KV · conector ${version}, canal ${canal}. Caché ${CACHE_S} s.`];
  try {
    partes.push('', versionReglas(await archivo(env, 'empresa/carrear-reglas/SKILL.md', f)));
    if (que === 'liberaciones' || que === 'todo') {
      // 18-dic: ya no la foto fija estado/liberaciones.md (era del 9-dic); el embudo vivo es el registro «mejora».
      let lib: string;
      if (!env.ESTADO_TOKEN) lib = '_Este Worker no tiene acceso al registro «mejora» (ESTADO_TOKEN). Usa «mejora» › listar._';
      else { try { lib = await porEtapa(env as any, f, now); } catch (e: any) { sinCache = true; lib = `_No pude leer el registro «mejora» (${e?.message || e}). Usa «mejora» › listar._`; } }
      partes.push('', '## Liberaciones (registro «mejora», por etapa)', lib);
    }
    if (que === 'uso') partes.push('', '## Uso de probadores (telemetría mínima, sin contenido)', await resumenUso(env.OAUTH_KV as any, canal, 14, now));
    if (que === 'versiones' || que === 'todo') {
      const [beta, real] = await Promise.all([leerPublicada(env.OAUTH_KV as any, 'beta'), leerPublicada(env.OAUTH_KV as any, 'real')]);
      partes.push('', '## Versiones vigentes (KV)', lineaVersion('beta', beta), lineaVersion('real', real), '- **lab**: sin versiones; siempre lo último de `main`.');
      const [hu, ver] = await Promise.all([archivo(env, 'salida/huellas.json', f), archivo(env, 'VERSIONES.md', f)]);
      partes.push('', '## Agentes y huellas (salida/huellas.json)', resumenHuellas(hu));
      if (ver !== null) partes.push('', '## VERSIONES.md', ver.trim());
    }
  } catch (e: any) {
    return { error: `No pude leer el estado en GitHub (${e?.message || e}). Inténtalo en un minuto.` };
  }
  const texto = partes.join('\n');
  if (!sinCache) { try { await env.OAUTH_KV.put(clave, JSON.stringify({ at: now.toISOString(), texto }), { expirationTtl: CACHE_S }); } catch {} }
  return { texto };
}

// Visibilidad: solo el equipo (EQUIPO), en cualquier canal. El canal ya no cuenta (homologación Beta/Real, 9-dic-2026).
export const estadoVisible = (_canal: string, equipo: boolean) => equipo;

// Línea que «initialize» añade a las instructions cuando conecta alguien del EQUIPO ('' para el resto).
export function lineaEquipo(canal: string, equipo: boolean): string {
  if (!equipo) return '';
  return ' Equipo de CarrEar: los agentes de empresa (CTO, Arquitecto, Versiones, PMO, Finanzas, Comercial, Secretario General, DPO, Personas, Registro, Mejoras, Pruebas, Revisión) se cargan con la herramienta «empresa» (primero agente «reglas», luego el pedido); nunca se buscan en skills.' +
    (estadoVisible(canal, equipo) ? ' El estado de la empresa (liberaciones abiertas, versiones beta/real, huellas de los agentes) se lee con la herramienta «estado» antes de contestar estatus. Las mejoras se piden, comentan, firman y trabajan con «mejora»: antes de construir algo, tómala con accion «tomar»; si la tiene otra cuenta, no la toques.' : '');
}
