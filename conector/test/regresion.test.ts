// Puerta de no regresión de carrear-kit (1.3; decisión de Eric 11-dic 17:53). Pareja de generador/regresion_check.py
// de carrear-fuente: por cada arreglo ya publicado del kit, una comprobación concreta de que sigue en esta rama.
// Cada arreglo nuevo del kit añade aquí su línea en la misma PR que lo construye. Corre con `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { claveLic, canalDe, webRoute } from '../src/web.ts';
import { PLUGIN_MINIMO, estadoPlugin } from '../src/plugin.ts';
import { correoUnaVez } from '../src/correo.ts';

const K = new URL('../../', import.meta.url).pathname; // raíz de carrear-kit
// En el código (.ts) los patrones se buscan sin comentarios: una guarda comentada no cuenta como presente.
const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(),])\/\/.*$/gm, '$1');
// En HTML se quitan los comentarios <!-- … -->: un texto comentado tampoco cuenta.
const sinComentariosHtml = (t: string) => t.replace(/<!--[\s\S]*?-->/g, '');
const leer = (p: string) => { const t = readFileSync(K + p, 'utf8'); return p.endsWith('.ts') ? sinComentarios(t) : p.endsWith('.html') ? sinComentariosHtml(t) : t; };
const WEB = 'conector/src/web.ts', IDX = 'conector/src/index.ts', COR = 'conector/src/correo.ts', HTML = 'conector/public/index.html';
const HUMO = 'plugins/carrear-humo', BETA = 'plugins/carrear-beta';

// id → [archivo, patrón, qué protege]
export const ARREGLOS: Record<string, [string, RegExp, string][]> = {
  'kit#5 B8': [[`${HUMO}/skills/carrear-instalar-humo/SKILL.md`, /Paso 1 — Proyecto «Digital Brain»/, 'el instalador comprueba que el chat vive en el proyecto'],
    [`${BETA}/skills/carrear-instalar/SKILL.md`, /instrucciones` del conector CarrEar con `\{"agente": "instalador"\}/, 'instalador versionado por el conector']],
  'kit#8 B9': [['conector/src/plugin.ts', /export const PLUGIN_MINIMO/, 'versión mínima del plugin'],
    [IDX, /estadoPlugin/, '«licencia» avisa de plugin viejo']],
  'kit#9': [[HTML, /Con el plan gratuito de Claude el uso es limitado/, 'plan de pago recomendado (es), sin decir que Free no instala'],
    [HTML, /On Claude’s free plan usage is limited/, 'plan de pago recomendado (en)'],
    [HTML, /<section id="thanks"[^>]*data-lenis-prevent/, 'la página de gracias baja con la rueda (#15)'],
    ['conector/public/video/install-es.mp4', /[\s\S]/, 'vídeo de instalación es'],
    ['conector/public/video/install-en.mp4', /[\s\S]/, 'vídeo de instalación en'],
    ['conector/public/video/install-fr.mp4', /[\s\S]/, 'vídeo de instalación fr']],
  'kit#13': [[HTML, /Un solo Gmail para todo/, 'aviso «un solo Gmail» (es)'], [HTML, /Un seul Gmail pour tout/, 'aviso (fr)'],
    [HTML, /One Gmail for everything/, 'aviso (en)']],
  'kit#19': [['.claude-plugin/marketplace.json', /"name": "carrear"[\s\S]*"name": "carrear-beta"/, 'nombres como en la tienda']],
  'kit#18': [[IDX, /x\.name !== 'empresa' \|\| esEquipo\(env, email\)/, '«empresa» solo para EQUIPO'],
    [IDX, /\(x\.name !== 'estado' && x\.name !== 'mejora'\) \|\| veEstado/, '«estado» y «mejora» solo para EQUIPO']],
  'kit#10': [[WEB, /REFRESCO_MS = 6 \* 3600 \* 1000/, 'la licencia de pago se revalida en Stripe cada 6 h'],
    [WEB, /if \(deSub && deSub !== email\.toLowerCase\(\)\) return l;/, 'licencia solo si el correo de Stripe coincide'],
    ['conector/public/condiciones/index.html', /^(?![\s\S]*POR COMPLETAR)/, 'condiciones sin marcadores (#21)'],
    ['conector/public/privacidad/index.html', /^(?![\s\S]*POR COMPLETAR)/, 'privacidad sin marcadores (#21)']],
  'kit#7 #14 #19': [[HTML, /\(el que se llama solo «carrear», no «carrear-beta»\)/, 'los pasos de Real dicen instalar «carrear»'],
    [HTML, /if\(!BETA\)return a;const R=\[\["el que se llama solo «carrear», no «carrear-beta»", "el que se llama «carrear-beta»/, 'en Beta, gracias nombra «carrear-beta»']],
  'kit#31': [[WEB, /'payment_method_types\[0\]': 'card'/, 'Stripe solo con tarjeta'],
    [HTML, /Acepto las <a href=\\"\/condiciones\/\\" target=\\"_blank\\">condiciones del piloto<\/a> y el <a href=\\"\/privacidad\/\\"/, 'casilla con enlace a Condiciones y Privacidad'],
    [HTML, /\["Una computadora","\(Windows o Mac\)/, '«computadora»']],
  'kit#35': [[COR, /responde a este correo y cuéntanos qué intentabas y qué pasó/, 'la ayuda promete solo lo que existe en Real']],
  'kit#22 regalo': [[IDX, /origen: 'regalo'/, '«licencia» distingue el regalo'],
    [WEB, /regaloVigente = canalDe\(env\) === 'real'/, 'regalo sin Stripe solo en Real']],
  'kit#26': [[WEB, /export function claveLic/, 'licencias por canal'],
    [COR, /email\.includes\(':'\)\) continue/, 'en Real los correos no tocan claves de otro canal'],
    [COR, /if \(!key\) return \{ ok: false, motivo: 'sin BIRD_API_KEY' \}/, 'sin BIRD_API_KEY no se manda nada'],
    [COR, /const marca = `mail:\$\{tipo\}:\$\{canalDe\(env\)\}:\$\{await huella\(email\)\}`/, 'cada correo una sola vez, marca con huella, no el correo en claro (DPO)']],
  'm-20261210-bienvenida-inmediata': [[COR, /export async function bienvenidasPendientes/, 'bienvenida de regalos cada 15 min'],
    [IDX, /ev\?\.cron === CRON_BIENVENIDA\) ctx\.waitUntil\(bienvenidasPendientes/, 'el cron de 15 min solo manda bienvenidas'],
    ['conector/wrangler.toml', /\[env\.beta\.triggers\]\ncrons = \["37 8 \* \* \*", "\*\/15 \* \* \* \*"\]/, 'cron de 15 min en Beta'],
    ['conector/wrangler.toml', /\n\[triggers\]\ncrons = \["37 8 \* \* \*", "\*\/15 \* \* \* \*"\]/, 'cron de 15 min en Real'],
    [COR, /if \(await env\.OAUTH_KV\.get\(candado\)\) return \{ ok: false, motivo: 'envío en curso' \}/, 'candado corto antes de enviar'],
    [COR, /aviso14: \(web: string\) => `Recibes este correo porque hay una licencia regalo de CarrEar con esta dirección: la pediste tú en un formulario o alguien nos la dio/, 'aviso RGPD de la DPO, neutro desde el 21-dic (m-20261221-web-de-real-antes-del-8-ene-el-alta-de-e)'],
    [COR, /unos 20 minutos para instalar y luego unos 10 por agente/, 'bienvenida de piloto con los tiempos de #48'],
    ['conector/public/privacidad/index.html', /<h3 id="regalo">Si te regalaron una licencia<\/h3>[\s\S]*<h3 id="gift">[\s\S]*<h3 id="cadeau">/, 'privacidad: invitado de un regalo en es/en/fr (DPO, cond. A)']],
  'm-20261218-licencias-regalo-borrar-a-peticion-derec': [
    ['README.md', /con el script `generador\/licencia_regalo\.py` de carrear-fuente desde su Mac \(reglas de empresa §20/, 'sin comando de KV a mano en el README (§20)'],
    ['README.md', /Supresión a petición de la persona: `--borrar`/, 'supresión con el script'],
    ['conector/public/privacidad/index.html', /cada canal guarda la suya aparte y este aviso vale para todas/, 'aviso art. 14 para Beta y Lab']],
  'm-20261216-dpo-textos-para-clientes-claros': [
    ['conector/public/privacidad/index.html', /<td>Versión de CarrEar<\/td>/, 'privacidad: versión por cuenta'],
    ['conector/public/privacidad/index.html', /<td>Marcas de correos enviados<\/td>/, 'privacidad: marcas de correo enviado'],
    ['conector/public/privacidad/index.html', /Marcas de correos enviados<\/strong>: 400 días/, 'privacidad: plazo alineado con el KV (400 días)'],
    ['conector/public/privacidad/index.html', /producto \(My CarrEar o CarrEar Works\), modo \(de prueba o real\), el canal en el que vale/, 'privacidad: producto, modo y canal de la licencia']],
  'm-20261221-antiduplicados-antes-de-cada-pr-regla-co': [
    ['.github/workflows/duplicados.yml', /run: python3 \.github\/scripts\/duplicados\.py/, 'workflow antiduplicados en el kit'],
    ['.github/scripts/duplicados.py', /MARCA = '<!-- duplicados -->'/, 'un solo comentario por PR']],
  'm-20261221-tablero-del-pipeline-por-etapas-visible-': [
    ['conector/src/compartido.ts', /export const ETAPAS = \['por construir', 'probándose en Lab', 'lista para Beta', 'probándose en Beta', 'lista para Real', 'en Real'\];/, 'las seis etapas del pipeline'],
    ['conector/src/compartido.ts', /if \(accion === 'terminar'\) \{ m\.estado = 'hecha'; if \(!m\.etapa \|\| m\.etapa === 'por construir'\) m\.etapa = 'probándose en Lab'; \}/, 'terminar la pone en Lab'],
    ['conector/src/compartido.ts', /'## Pipeline \(de Lab a Real\)'/, '«estado» › liberaciones enseña el pipeline']],
  'registro-mas-de-1mb (25-dic, opción C)': [
    ['conector/src/compartido.ts', /if \(!texto\.trim\(\) \|\| size > UN_MB\) \{/, 'más de 1 MB o content vacío: se lee el blob del mismo sha'],
    ['conector/src/compartido.ts', /Accept: 'application\/vnd\.github\.raw'/, 'el blob se pide en crudo'],
    ['conector/src/compartido.ts', /if \(!texto\.trim\(\)\) throw new Error\(`registro ilegible/, 'nunca JSON.parse de una cadena vacía'],
    ['conector/src/compartido.ts', /if \(r\.status === 409\) return \{ conflicto: true \};/, 'solo el 409 se reintenta; el 422 se enseña'],
    ['conector/src/compartido.ts', /if \(intento < INTENTOS\) await dormir\(espera\(intento\)\);/, 'reintentos con espera creciente y azar'],
    ['conector/src/compartido.ts', /está archivada: pide una nueva/, 'no se escribe sobre una archivada'],
    ['conector/src/compartido.ts', /const ARCHIVADAS = 'mejoras-archivo\.json';/, 'archivo de cerradas, solo lectura'],
    ['conector/src/compartido.ts', /JSON no válido \$\{dondeFalla\(e\)\}/, 'DPO: del JSON roto solo la posición, nunca el texto'],
    ['conector/src/compartido.ts', /export const UMBRAL_AVISO_BYTES = 900 \* 1024;/, 'aviso de tamaño a ~900 KB'],
    ['conector/src/compartido.ts', /catch \(e: any\) \{ fallo = String\(e\?\.message \|\| e\); archivadas = \{\}; \}/, 'archivo de cerradas caído: se sigue sin él y se avisa']],
  'm-20261218-estado-liberaciones-sirve-la-foto-del-9-': [
    ['conector/src/estado.ts', /lib = await porEtapa\(env as any, f, now\)/, '«estado» › liberaciones lee el registro «mejora»'],
    ['conector/src/estado.ts', /'## Liberaciones \(registro «mejora», por etapa\)'/, 'título nuevo: ya no la foto fija del 9-dic']],
  'm-20261215-telemetria-minima-de-probadores-que-agen': [
    ['conector/src/telemetria.ts', /if \(canal === 'lab' \|\| equipo \|\| !email\) return false;/, 'sin lab ni equipo'],
    ['conector/src/telemetria.ts', /export const TEL_TTL_S = 365 \* 86400;/, 'caduca a los 12 meses'],
    ['conector/src/index.ts', /anotarUso\(env\.OAUTH_KV as any, canal\(env\), props\.email, 'instrucciones'/, 'anota al cargar un agente'],
    ['conector/public/privacidad/index.html', /<td>Uso \(piloto\)<\/td>/, 'la privacidad lo dice'],
    ['conector/src/telemetria.ts', /if \(await kv\.get\('tel:no:' \+ h\)\) return false;/, 'oposición respetada'],
    ['conector/src/telemetria.ts', /if \(usadas >= TEL_MAX_DIA\) return false;/, 'cupo diario de escrituras'],
    ['conector/src/index.ts', /ctx\?\.waitUntil\?\.\(anotarUso\(/, 'sin espera en las llamadas'],
    ['conector/public/condiciones/index.html', /qué días abres CarrEar y qué agentes cargas/, 'y las condiciones']],
  'm-20261218-gravedad-alta-aligerar-de-verdad-los-cha': [
    ['conector/src/secciones.ts', /const MARCA = \/<!--\\s\*nucleo-chat:/, 'núcleo por chat con la marca del método'],
    ['conector/src/secciones.ts', /if \(!nucleo\) return partes\.filter/, 'métodos viejos se sirven igual'],
    ['conector/src/index.ts', /seccion\(texto, args\?\.paso \? String\(args\.paso\) : undefined, agente\)/, 'Beta y Real usan el núcleo']],
  'm-20261217-lab-sin-crons': [['conector/wrangler.toml', /\[env\.lab\.triggers\]\ncrons = \[\]/, 'Lab sin crons: no supera el límite de 5 ni quita el */15 a Real']],
  'enlaces legales y confianza': [[WEB, /Acepto las <a href="\/condiciones\/"[^>]*>condiciones de uso<\/a> y la <a href="\/privacidad\/"/, 'condiciones y privacidad con enlace en /empezar-simple (#31)'],
    ['conector/public/index.html', /¿Es seguro conectar mi correo y mi calendario\?/, 'pregunta de seguridad con enlaces oficiales']],
  'canales separados': [[IDX, /leerDeCanal\(env\.OAUTH_KV as any, canal\(env\), claveAgente\(agente, v\.version\)\)/, 'el método se lee por canal: un parche en Beta no llega a Real'],
    ['conector/src/versiones.ts', /return canal === 'real' \? clave : clave\.replace/, 'Real usa solo sus claves de siempre']],
  'm-20261216-lab-solo-equipo': [[IDX, /const soloEquipoLab = \(env: Env, email: string\) => !esLab\(env\) \|\| esEquipo\(env, email\);/, 'Lab solo para el EQUIPO'],
    [IDX, /tools: soloEquipoLab\(env, props\.email\) \? herramientasPara\(env, props\.email\) : \[\]/, 'fuera del equipo, Lab no enseña herramientas'],
    [IDX, /if \(!soloEquipoLab\(env, props\.email\)\) return rpc\(id,/, 'fuera del equipo, Lab no ejecuta nada'],
    [WEB, /if \(propia \|\| canalDe\(env\) === 'real' \|\| canalDe\(env\) === 'lab'\) return propia;/, 'Lab no acepta la licencia de Real: solo lic:lab: o la lista del piloto']],
  'm-20261216-lab-carrear': [[IDX, /title: esLab\(env\) \? 'carrear' : 'CarrEar'/, 'el conector de Lab se presenta como «carrear»: las páginas lo encuentran']],
  'm-20261216-cascaron-works': [['pagina/carrear-works.html', /PROD = 'works';\n  window\.CR_PRODUCTO = PROD;/, 'el cascarón Works se declara Works antes de cargar la página'],
    ['pagina/carrear-works.html', /if\(lic\.producto !== PROD\)\{ saveC\(\{ ok: false, at: Date\.now\(\) \}\); gate\(t\('noworks'\), ''\); return; \}/, 'sin licencia Works, no se abre'],
    ['pagina/carrear-works.html', /if\(man\.producto !== PROD\)\{ throw/, 'solo acepta un manifiesto de Works'],
    ['pagina/carrear-works.html', /DBN = 'carrear-codigo-works'/, 'caché propia: nunca mezcla el código de My CarrEar'],
    ['pagina/carrear-works.html', /lic: \{ estado: lic\.estado, producto: lic\.producto, addons: lic\.addons \|\| \[\], hasta: lic\.hasta \|\| '' \}/, 'la caché guarda solo producto, add-ons y fecha (DPO)']],
  'm-20261218-cascaron-movil-la-barra-de-chats-cr-chat': [[`${BETA}/skills/carrear-instalar/carrear.html`, /'@media \(max-width:560px\)\{#cr-chats\{bottom:calc\(84px \+ env\(safe-area-inset-bottom,0px\)\);z-index:204\}\}'/, 'en móvil la barra de chats va encima de la barra de abajo y no tapa «Mails» ni «Más»']],
  'm-20261216-dos-paginas': [[IDX, /return servirPagina\(env\.OAUTH_KV as any, canal\(env\), lic, args\)/, '«pagina» pasa por servirPagina'],
    ['conector/src/paginas.ts', /: \(\(await kv\.get\(`pagina:\$\{canal\}`, 'json'\)\) as any\) \|\| \(\(await kv\.get\('pagina:actual', 'json'\)\) as any\);/, 'pagina() sin producto: pagina:<canal> y respaldo pagina:actual, como antes'],
    ['conector/src/paginas.ts', /\? \(\(await kv\.get\(`works:\$\{canal\}`, 'json'\)\) as any\)\n/, 'Works solo lee works:<canal>, sin respaldo'],
    ['conector/src/paginas.ts', /export const CANALES_WORKS = \['lab'\];/, 'Works solo en Lab hasta el lanzamiento B2B'],
    [IDX, /if \(!agentePermitido\(agente, canal\(env\), productoDe\(lic\)\)\)/, 'agentes B2B solo con licencia works y canal abierto']],
  'Stripe prueba': [[WEB, /function esPrueba\(env: WebEnv\) \{ return \/\^\(sk\|rk\)_test_\//, 'solo claves de prueba'],
    [WEB, /if \(ev\.livemode\) return new Response\('solo modo prueba'/, 'los eventos en vivo se descartan']],
  'm-20261218-borrado-automatico-de-cuentas-sin-uso-a-': [[IDX, /registrarUso\(env\.OAUTH_KV as any, canal\(env\), props\.email, esEquipo\(env, props\.email\)\)/, '«licencia» anota el último uso por huella (borrado a los 12 meses)'],
    [IDX, /revisarSinUso\(env\.OAUTH_KV as any, canal\(env\),/, 'el cron diario hace el recuento en seco de cuentas sin uso'],
    ['conector/src/uso.ts', /export const SIN_USO_DIAS = 365;/, '12 meses, como dice la política de privacidad']],
};

// Lo que no vive en este repositorio, con su motivo.
export const NO_COMPROBABLE: Record<string, string> = {
  'Leo antidup WhatsApp (lab-20261126-leo-antidup)': 'Worker y Vigía de WhatsApp de la cuenta Lab: no están en carrear-kit ni en carrear-fuente',
  'Leo reintento Bird WhatsApp (p-cto-wa-reintento-20261126)': 'mismo Worker de WhatsApp de Lab, fuera de los repositorios',
  'p-0342 dominio del conector': 'configuración de rutas y DNS en Cloudflare (no en wrangler.toml de este repositorio)',
};

function falta(textos: Record<string, string> = {}) {
  const out: string[] = [];
  for (const [id, cs] of Object.entries(ARREGLOS)) for (const [a, rx, que] of cs) {
    const t = a in textos ? textos[a] : existsSync(K + a) ? (a.endsWith('.mp4') ? 'x' : leer(a)) : null;
    if (t === null) out.push(`${id}: no existe ${a} (${que})`);
    else if (!rx.test(t)) out.push(`${id}: falta en ${a} · ${que}`);
  }
  return out;
}

test('regresión: cada arreglo publicado del kit sigue en esta rama', () => {
  assert.deepEqual(falta(), []);
});

test('regresión: cada comprobación salta de verdad si se quita su patrón', () => {
  for (const [id, cs] of Object.entries(ARREGLOS)) for (const [a, rx] of cs) {
    const t = a.endsWith('.mp4') ? '' : leer(a);
    const roto = a.endsWith('.mp4') ? '' : rx.source.startsWith('^(?!') ? t + '\nPOR COMPLETAR\n' : t.replace(new RegExp(rx.source, 'g'), '');
    assert.ok(falta({ [a]: roto }).some((m) => m.startsWith(id + ':') && m.includes(a)), `${id} no salta en ${a}`);
  }
});

test('regresión #26: claves de licencia por canal (Real lic:, Beta lic:beta:, Lab lic:lab:)', () => {
  assert.equal(claveLic({}, 'A@x.com'), 'lic:a@x.com');
  assert.equal(claveLic({ CANAL: 'beta' }, 'a@x.com'), 'lic:beta:a@x.com');
  assert.equal(claveLic({ CANAL: 'lab' }, 'a@x.com'), 'lic:lab:a@x.com');
  assert.equal(canalDe({ CANAL: 'otro' }), 'real');
});

test('regresión B9: cada cascarón manda su versión, igual a la de su plugin.json y no menor que la mínima', () => {
  for (const [dir, nombre] of [[HUMO, 'carrear'], [BETA, 'carrear-beta']] as const) {
    const v = JSON.parse(leer(`${dir}/.claude-plugin/plugin.json`)).version;
    const skills = ['claire', 'helena', 'leo', 'marco', 'maya', 'nina'].map((a) => `${dir}/skills/carrear-${a}/SKILL.md`);
    for (const s of skills) assert.ok(leer(s).includes(`{"plugin": {"nombre": "${nombre}", "version": "${v}"}}`), `${s} no manda ${nombre} ${v}`);
    assert.equal(estadoPlugin({ nombre, version: v })?.aviso ?? null, null, `${nombre} ${v} está por debajo de ${PLUGIN_MINIMO[nombre]}`);
  }
});

test('regresión Stripe (prueba de comportamiento): un evento en vivo bien firmado se descarta sin tocar licencias ni llamar a Stripe', async () => {
  const m = new Map<string, string>();
  const env: any = { CANAL: 'real', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_prueba',
    OAUTH_KV: { async get(k: string) { return m.get(k) ?? null; }, async put(k: string, v: string) { m.set(k, v); }, async delete(k: string) { m.delete(k); } } };
  let llamadas = 0; (globalThis as any).fetch = async () => { llamadas++; return new Response('{}'); };
  const body = JSON.stringify({ livemode: true, type: 'checkout.session.completed', data: { object: { subscription: 'sub_1', metadata: { email: 'a@x.com' } } } });
  const t = Math.floor(Date.now() / 1000);
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('whsec_prueba'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${body}`)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const req = new Request('https://x.test/stripe/webhook', { method: 'POST', body, headers: { 'Stripe-Signature': `t=${t},v1=${firma}` } });
  const r = await webRoute(req, env, new URL(req.url));
  assert.equal(await r!.text(), 'solo modo prueba');
  assert.equal(llamadas, 0); assert.equal(m.size, 0);
});

test('regresión #26 (prueba de comportamiento): el mismo correo sale una sola vez y la marca no lleva el correo en claro', async () => {
  const m = new Map<string, string>();
  const env: any = { CANAL: 'real', BIRD_API_KEY: 'k', OAUTH_KV: { async get(k: string) { return m.get(k) ?? null; }, async put(k: string, v: string) { m.set(k, v); } } };
  let envios = 0; (globalThis as any).fetch = async () => { envios++; return new Response('{}', { status: 200 }); };
  const l: any = { estado: 'activa', addons: [], hasta: '2027-01-20', origen: 'regalo' };
  const a = await correoUnaVez(env, 'bienvenida', 'Alguien@Ejemplo.test', l, 'https://x.test');
  const b = await correoUnaVez(env, 'bienvenida', 'Alguien@Ejemplo.test', l, 'https://x.test');
  assert.equal(a.ok, true); assert.equal(b.ok, false); assert.equal((b as any).motivo, 'ya enviado'); assert.equal(envios, 1);
  for (const k of m.keys()) assert.ok(k.startsWith('mail:bienvenida:real:') && !/@|alguien|ejemplo/i.test(k), `marca con el correo en claro: ${k}`);
});

test('regresión incidente 16-dic (m-20261217-candado-despliegue-y-recarga-reglas): Real y Beta llevan el candado de rama en wrangler.toml', async () => {
  const { readFileSync } = await import('node:fs');
  const t = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  assert.match(t, /^\[build\]\s*\ncommand = "node scripts\/rama\.mjs real"/m);
  assert.match(t, /^\[env\.beta\.build\]\s*\ncommand = "node scripts\/rama\.mjs beta"/m);
  assert.match(t, /^\[env\.lab\.build\]\s*\ncommand = "node scripts\/rama\.mjs lab"/m);
  const { decidir } = await import('../scripts/rama.mjs');
  assert.equal(decidir({ canal: 'beta', rama: 'main', head: 'a', origen: 'a', limpio: true, ci: false }).ok, false);
});
