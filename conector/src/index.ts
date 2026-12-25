// CarrEar · conector mínimo (prueba T2, doc «Instalación de cliente»).
// Un solo Worker: servidor de autorización (entrar con Google) + MCP en /mcp con 2 herramientas de solo lectura.
// Guarda solo: id y correo de Google (cifrados en el token, como props). Nunca contenido del usuario.
import { guardarMiPagina } from './mipagina.ts';
import { OAuthProvider, AuthorizationError, CimdFetchError } from '@cloudflare/workers-oauth-provider';
import type { ConsentDescription } from '@cloudflare/workers-oauth-provider';
import { webRoute, licVigente } from './web';
import { correosDelDia, bienvenidasPendientes } from './correo';
import { metodoLab, metodoEmpresa, ramaDe, EMPRESA } from './lab';
import { separarDev } from './espacio';
import { estadoVersion, versionParaServir, fijarVersion, cambiosDe, claveAgente, leerDeCanal, avisoVersion } from './versiones';
import { leerEstado, QUE, estadoVisible, lineaEquipo } from './estado';
import { estadoPlugin } from './plugin';
import { mejora, ACCIONES, DECISIONES, ETAPAS } from './compartido';
import { servirPagina, productoDe, agentePermitido } from './paginas';
import { anotarUso } from './telemetria';
import { registrarUso, revisarSinUso } from './uso';
import { seccion } from './secciones';

interface Env {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: any;
  GOOGLE_CLIENT_ID: string;      // variable (no secreta)
  GOOGLE_CLIENT_SECRET: string;  // secreto: se pone en Cloudflare › Settings › Variables, nunca en el código
  LICENCIAS_ACTIVAS: string;     // correos con licencia de prueba, separados por comas
  PAGO_URL: string;              // enlace de pago (piloto: página de prueba)
  LICENCIA_EXTRAS?: string;      // opcional: «correo=nina,marco;correo2=pro». Sin la variable: piloto con todos los extras
  STRIPE_SECRET_KEY?: string;    // secreto: clave de PRUEBA de Stripe (la pone Eric en Cloudflare)
  STRIPE_WEBHOOK_SECRET?: string;// secreto: whsec_… del aviso /stripe/webhook
  PUBLIC_URL?: string;
  CANAL?: string;                // «real» (clientes), «beta» (cuenta de prueba) o «lab» (cuenta de Eric). Sin la variable: real
  GITHUB_TOKEN?: string;         // secreto: token de SOLO LECTURA del repo privado de la fuente (lo pone Eric). Lab: métodos; todos los canales: «empresa» y «estado» (solo equipo)
  FUENTE_REPO?: string;          // «carrear-team/carrear-fuente» por defecto
  FUENTE_RAMA?: string;          // «main» por defecto
  FUENTE_RAMAS?: string;         // solo lab, opcional: «correo=rama;…» para probar una rama con una cuenta (lab.ts). Lleva correos: nunca en este repo público
  EQUIPO?: string;               // secreto: correos del equipo que construye CarrEar (separados por comas). Solo ellos ven «empresa», «estado» y «mejora» (cualquier canal)
  ESTADO_TOKEN?: string;         // secreto (cualquier canal con equipo): token con escritura SOLO en el repo privado carrear-estado (lo pone Eric). Herramienta «mejora» (fase 2)
  ESTADO_REPO?: string;          // «carrear-team/carrear-estado» por defecto
  DECISORES?: string;            // secreto: correos que pueden «decidir» una mejora (Eric)
}
type Props = { sub: string; email: string };

const esc = (v: string) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const VERSION = '0.8.9';
const CRON_BIENVENIDA = '*/15 * * * *'; // el mismo texto que en wrangler.toml (real y beta)
// El método (capa 1) NO está en este código ni en el repo: vive en el KV privado de Cloudflare
// (claves «metodo:<version>:<agente>»; la 0.2 antigua, «metodo:<agente>»). Cada licencia apunta a su versión (versiones.ts).
const AGENTES = ['claire', 'leo', 'helena', 'nina', 'marco', 'maya', 'nina-business', 'marco-works', 'reglas', 'instalador']; // «instalador» = método del Instalador, versionado como los agentes (1.1) // «reglas» = reglas comunes de clientes (comun/carrear-reglas), p-0331
// B2B (nina-business, marco-works): licencia producto works + canal abierto a Works (hoy solo lab). Antes SOLO_LAB (4-dic-2026).
const canal = (env: Env) => { const c = String(env.CANAL || 'real').toLowerCase(); return c === 'beta' || c === 'lab' ? c : 'real'; };
const esLab = (env: Env) => canal(env) === 'lab';
// Lab es solo para el equipo (Eric, 16-dic-2026): fuera del EQUIPO no ve herramientas ni puede usarlas, tenga la licencia que tenga.
const soloEquipoLab = (env: Env, email: string) => !esLab(env) || esEquipo(env, email);
const esEquipo = (env: Env, email: string) => String(env.EQUIPO || '').toLowerCase().split(/[\s,;]+/).filter(Boolean).includes(String(email || '').toLowerCase());
// «estado» (fase 1, solo lectura) y «mejora»: solo el equipo (EQUIPO), en cualquier canal (estado.ts).
const veEstado = (env: Env, email: string) => estadoVisible(canal(env), esEquipo(env, email));
// Herramientas visibles para esta cuenta en este canal.
function herramientasPara(env: Env, email: string) {
  return TOOLS.filter((x) => (x.name !== 'mi_pagina' || canal(env) !== 'real') && (x.name !== 'empresa' || esEquipo(env, email)) && ((x.name !== 'estado' && x.name !== 'mejora') || veEstado(env, email)));
}
const INSTR_BASE = 'Conector de CarrEar. Antes de cualquier trabajo de CarrEar llama a «licencia». Si está inactiva, muestra su mensaje y el enlace, y para. Si trae «version.disponible», avisa según el método (Claire lo ofrece; los demás, una línea). El método de cada agente se pide con «instrucciones»; la versión solo la cambia el Instalador con «fijar_version» y el sí del usuario.';
// Línea extra para el equipo (Eric, 8-dic-2026): agentes de empresa con «empresa» (nunca en skills); estado con «estado».
const instruccionesPara = (env: Env, email: string) => INSTR_BASE + lineaEquipo(canal(env), esEquipo(env, email));


function page(title: string, body: string, status = 200, headers?: Headers) {
  const h = headers ?? new Headers();
  h.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:520px;margin:48px auto;padding:0 16px;color:#18234f}
h1{font-size:22px}button{font:600 15px system-ui;padding:10px 18px;border-radius:10px;border:0;background:#18234f;color:#fff;cursor:pointer}
button.sec{background:#eef1f8;color:#18234f;margin-left:8px}small{color:#737b93}</style>${body}`, { status, headers: h });
}

function consentPage(d: ConsentDescription, handle: string) {
  const name = esc(d.clientName || 'Claude');
  return `<h1>Conectar CarrEar con ${name}</h1>
<p>${name} podrá comprobar tu acceso a CarrEar con tu cuenta de Google. CarrEar solo ve tu correo; nunca tu Gmail, tu Drive ni tus chats.</p>
<p><small>Destino: ${esc(d.redirectHost)}${d.clientDomain ? ' · publicado por ' + esc(d.clientDomain) : ''}</small></p>
${d.redirectIsLoopback ? '<p><strong>Esto envía el acceso a una app de tu ordenador.</strong> Sigue solo si acabas de empezar a conectarte desde ella.</p>' : ''}
<form method="post"><input type="hidden" name="handle" value="${esc(handle)}">
${d.scope.map((s) => `<input type="hidden" name="scope" value="${esc(s)}">`).join('')}
<p><button name="decision" value="approve">Permitir</button><button class="sec" name="decision" value="deny">Cancelar</button></p></form>`;
}

async function s256(v: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const defaultHandler = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const oauth = env.OAUTH_PROVIDER;
    try {
      const w = await webRoute(req, env as any, url);
      if (w) return w;
      if (url.pathname === '/') return page('CarrEar', `<h1>Conector CarrEar ${VERSION}</h1><p>Funciona. Añádelo desde el paquete CarrEar en Claude.</p>`);
      if (url.pathname === '/authorize' && req.method === 'GET') {
        const request = await oauth.parseAuthRequest(req);
        const details = await oauth.describeConsent(request);
        const consent = await oauth.beginConsent(request);
        return page('Conectar CarrEar', consentPage(details, consent.handle), 200, consent.headers);
      }
      if (url.pathname === '/authorize' && req.method === 'POST') {
        const form = await req.formData();
        const handle = String(form.get('handle'));
        if (form.get('decision') !== 'approve') {
          const denied = await oauth.denyConsent(req, handle);
          return new Response(null, { status: 302, headers: denied.headers });
        }
        const approved = await oauth.approveConsent(req, handle, { scope: form.getAll('scope').map(String) });
        const verifier = crypto.randomUUID() + crypto.randomUUID();
        const { state, headers } = await oauth.beginUpstream(approved.request, { data: { verifier }, headers: approved.headers });
        const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        g.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
        g.searchParams.set('redirect_uri', `${url.origin}/callback`);
        g.searchParams.set('response_type', 'code');
        g.searchParams.set('scope', 'openid email');
        g.searchParams.set('state', state);
        g.searchParams.set('code_challenge', await s256(verifier));
        g.searchParams.set('code_challenge_method', 'S256');
        g.searchParams.set('prompt', 'select_account');
        headers.set('Location', g.toString());
        return new Response(null, { status: 302, headers });
      }
      if (url.pathname === '/callback') {
        const { request: original, data, headers } = await oauth.finishUpstream(req);
        const code = url.searchParams.get('code');
        if (url.searchParams.get('error') || !code) {
          return page('CarrEar', '<h1>No se completó la conexión</h1><p>Vuelve a Claude e inténtalo otra vez.</p>', 400, headers);
        }
        const tok = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${url.origin}/callback`, grant_type: 'authorization_code', code_verifier: (data as any).verifier,
          }),
        });
        const t: any = await tok.json();
        if (!tok.ok || !t.access_token) return page('CarrEar', '<h1>Google no confirmó la cuenta</h1><p>Inténtalo otra vez.</p>', 502, headers);
        const ui: any = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${t.access_token}` } })).json();
        if (!ui.email || ui.email_verified === false) return page('CarrEar', '<h1>Esa cuenta no tiene un correo verificado</h1>', 400, headers);
        const props: Props = { sub: String(ui.sub), email: String(ui.email).toLowerCase() };
        const { redirectTo } = await oauth.completeAuthorization({ request: original, userId: props.sub, metadata: {}, scope: original.scope, props });
        headers.set('Location', redirectTo);
        return new Response(null, { status: 302, headers });
      }
      return new Response('No encontrado', { status: 404 });
    } catch (e: any) {
      if (e instanceof AuthorizationError && (e as any).redirectTo) return Response.redirect((e as any).redirectTo, 302);
      if (e instanceof AuthorizationError || e instanceof CimdFetchError) {
        return page('CarrEar', `<h1>No se pudo conectar</h1><p>${esc((e as any).description || 'La página caducó o se abrió en otro navegador.')} Vuelve a Claude e inténtalo otra vez.</p>`, 400);
      }
      throw e;
    }
  },
};

// ---------- MCP mínimo (JSON-RPC sobre HTTP, respuestas JSON) ----------
const TOOLS = [
  { name: 'hola', title: 'Hola CarrEar', description: 'Comprueba la conexión con CarrEar y devuelve con qué cuenta estás conectado.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'licencia', title: 'Mi acceso a CarrEar', description: 'Dice si el acceso a CarrEar de esta cuenta está activo y hasta cuándo. Si no lo está, da el enlace para activarlo. Llámala al empezar cualquier trabajo de CarrEar. Las skills del plugin pasan «plugin» con su nombre y versión: si el plugin está viejo, la respuesta trae «plugin.aviso» con los pasos para ponerlo al día.',
    inputSchema: { type: 'object', properties: { plugin: { type: 'object', description: 'Opcional, lo pasan las skills del plugin CarrEar: su nombre y su versión.', properties: { nombre: { type: 'string' }, version: { type: 'string' } }, additionalProperties: false } }, additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'instrucciones', title: 'Método de un agente CarrEar', description: 'Devuelve el método de trabajo de un agente de CarrEar (claire, leo, helena, nina, marco o maya) o, con agente «reglas», las reglas comunes que toda tarea carga primero, en la versión instalada de esta cuenta, solo si el acceso está activo. Las skills de CarrEar la llaman al empezar; sigue el texto que devuelve. Si el método trae núcleo, sin «paso» devuelve solo el núcleo y un índice de secciones bajo demanda; cada una se carga con «paso» cuando haga falta. Con «paso» devuelve solo la sección cuyo título lo contiene; «paso: "*"» devuelve el método entero. «version» solo la usa el Instalador para leer la versión disponible antes de actualizar.',
    inputSchema: { type: 'object', properties: { agente: { type: 'string', enum: ['claire', 'leo', 'helena', 'nina', 'marco', 'maya', 'nina-business', 'marco-works', 'reglas', 'instalador'] }, paso: { type: 'string', description: 'Opcional: parte del título de una sección, p. ej. «STAR» o «RESOLVER»; «*» = el método entero.' }, version: { type: 'string', description: 'Opcional, solo para el Instalador: la versión disponible (p. ej. «1.0»).' }, espacio: { type: 'string', enum: ['dev'], description: 'Opcional, solo lo pasa el plugin carrear-dev del equipo: nombres aparte para que Dev y Staging convivan en una cuenta.' } }, required: ['agente'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'cambios', title: 'Qué cambia en la versión nueva', description: 'Para el Instalador (modo ACTUALIZAR): devuelve lo que cambia en la versión disponible de esta cuenta. Sin «parte», la lista de partes y las novedades; con «parte» (procedimiento, reglas, tareas, config o novedades), su texto (CSV o Markdown).',
    inputSchema: { type: 'object', properties: { version: { type: 'string' }, parte: { type: 'string', enum: ['procedimiento', 'reglas', 'tareas', 'config', 'novedades'] } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'fijar_version', title: 'Cambiar la versión de mis agentes', description: 'Cambia la versión del método que reciben los agentes de esta cuenta: a la disponible (al terminar la actualización verificada) o a la anterior (durante 7 días). Úsala solo con el sí del usuario en este chat, y pasa confirmado: true.',
    inputSchema: { type: 'object', properties: { version: { type: 'string' }, confirmado: { type: 'boolean' } }, required: ['version', 'confirmado'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'empresa', title: 'Agente de empresa CarrEar', description: 'Solo para el equipo que construye CarrEar: devuelve el método en vivo (GitHub, main) de un agente de la empresa (cto, arquitecto, versiones, mejoras, pruebas, revision, comercial, finanzas, pmo, personas, registro, secretario-general, dpo, soporte o reglas). Es la única vía para cargar estos agentes: nunca los busques en skills. Carga primero «reglas» y luego el del agente; síguelo en este chat. Si el método trae núcleo, sin «paso» devuelve solo el núcleo y un índice de secciones bajo demanda; cada una se carga con «paso» cuando haga falta. Con «paso» devuelve solo la sección cuyo título lo contiene; «paso: "*"» devuelve el método entero. El estado de la empresa (liberaciones, versiones) se lee con «estado».',
    inputSchema: { type: 'object', properties: { agente: { type: 'string', enum: EMPRESA }, paso: { type: 'string', description: 'Opcional: parte del título de una sección.' } }, required: ['agente'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'estado', title: 'Estado de la empresa CarrEar', description: 'Solo para el equipo que construye CarrEar (cualquier canal), solo lectura: devuelve el estado de la empresa leído de GitHub (carrear-fuente, main; registro «mejora» en carrear-estado) y del KV. «que»: liberaciones (el pipeline de Lab a Real por etapa y el registro «mejora» por estado), uso (telemetría mínima de probadores de este canal: cuentas y agentes cargados por día, solo recuentos; no entra en «todo»), versiones (versión publicada en beta y real, huellas de los agentes y VERSIONES.md) o todo (por defecto). Úsala antes de contestar estatus de proyectos, liberaciones o versiones. Los agentes de empresa se cargan con «empresa», nunca desde skills.',
    inputSchema: { type: 'object', properties: { que: { type: 'string', enum: QUE, description: 'Opcional: liberaciones, versiones, uso o todo (por defecto; «uso» no entra en «todo»).' } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'mejora', title: 'Mejoras de la empresa CarrEar (compartido)', description: 'Solo para el equipo que construye CarrEar (cualquier canal): el registro compartido de mejoras entre todas las cuentas de Claude (repo privado carrear-estado). Cada escritura queda firmada con tu cuenta y, si lo dices, con el agente. «accion»: listar (opcional «estado»; con «hecha» o sin filtro incluye las archivadas), ver (también las archivadas, solo lectura), pedir (titulo, texto), comentar (id, texto), firmar (id, agente, ok, texto), decidir (id, decision; solo Eric), tomar (id: candado para trabajarla; nadie más la toca 48 h), soltar (id), terminar (id, texto con la evidencia; la pone en «probándose en Lab»), etapa (id, etapa, texto con la evidencia: mueve la mejora por el pipeline por construir → probándose en Lab → lista para Beta → probándose en Beta → lista para Real → en Real). ANTES de construir o cambiar algo de una mejora, tómala; si la tiene otra cuenta, no la toques. Nunca pongas correos, teléfonos, importes ni datos personales: usa IDs o enlaces.',
    inputSchema: { type: 'object', properties: { accion: { type: 'string', enum: ACCIONES }, id: { type: 'string', description: 'Id de la mejora (p. ej. m-20261209-firmas). En «pedir» es opcional.' }, titulo: { type: 'string' }, texto: { type: 'string', description: 'Texto del pedido, comentario, nota de firma o evidencia (máx. 1500; sin datos sensibles).' }, agente: { type: 'string', description: 'Agente con el que actúas (CTO, Arquitecto, Personas, Leo…). Obligatorio en «firmar».' }, ok: { type: 'boolean', description: 'Solo «firmar»: true = firma, false = no firma.' }, decision: { type: 'string', enum: DECISIONES }, estado: { type: 'string', description: 'Solo «listar»: filtra por estado (abierta, aprobada, en construcción, hecha…).' }, etapa: { type: 'string', enum: ETAPAS, description: 'En «etapa»: a dónde pasa. En «listar»: filtra por etapa.' } }, required: ['accion'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false } },
  { name: 'mi_pagina', title: 'Recordar el enlace de mi página', description: 'Guarda el enlace de la página CarrEar de esta cuenta (la personal o Works) para que el botón «Entrar» de la web lleve a cada uno a la suya. Lo llama la propia página al abrirse; solo guarda el enlace, nunca datos.',
    inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'Enlace de la página: https://claude.ai/artifact/<id>.' }, producto: { type: 'string', enum: ['mycarrear', 'works'] } }, required: ['url'], additionalProperties: false },
    annotations: { readOnlyHint: false, idempotentHint: true, destructiveHint: false, openWorldHint: false } },
  { name: 'pagina', title: 'Código de mi página CarrEar', description: 'Entrega el código de la página CarrEar del usuario, por partes, solo si el acceso está activo. Lo llama la propia página al abrirse; no hace falta llamarla desde un chat.',
    inputSchema: { type: 'object', properties: { parte: { type: 'integer', minimum: 0, description: 'Número de parte (desde 0). Sin él devuelve solo la versión y cuántas partes hay.' }, producto: { type: 'string', enum: ['mycarrear', 'works'], description: 'Opcional, lo pasa el cascarón de la página: mycarrear (por defecto) o works.' } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false } },
];

// Código de la página (capa 2): vive en el KV («pagina:<canal>» o, si no existe, «pagina:actual» = {version, partes}; «pagina:<version>:<n>» = texto), nunca en el repo público.
// 1.1: versión de página por canal (lab, beta, real), igual que los métodos; «pagina:actual» queda como respaldo común.
async function pagina(env: Env, email: string, args: any) {
  const lic = await licencia(env, email);
  if (lic.estado !== 'activa') return lic;
  // Dev: si la cuenta prueba una rama y esa rama tiene su página subida, se sirve esa (solo My CarrEar).
  const rama = esLab(env) && String(args?.producto || 'mycarrear').toLowerCase() === 'mycarrear' ? ramaDe(env, email) : undefined;
  if (rama && await env.OAUTH_KV.get(`pagina:lab:${rama}`)) return servirPagina(env.OAUTH_KV as any, `lab:${rama}`, lic, args);
  return servirPagina(env.OAUTH_KV as any, canal(env), lic, args); // sin «producto»: idéntica a la de antes (My CarrEar)
}

// Secciones largas que solo se sirven a petición (paso): el catálogo de reglas.
// 17-dic: el modo SUPERMERCADO de Claire también (se carga solo con paso «SUPERMERCADO», desde el botón de la página).
// seccion() y BAJO_DEMANDA viven en secciones.ts (núcleo por chat, 19-dic).

async function instrucciones(env: Env, email: string, args: any) {
  const lic = await licencia(env, email);
  if (lic.estado !== 'activa') return lic;
  const agente = String(args?.agente || '').toLowerCase();
  if (!AGENTES.includes(agente)) return { error: `Agente desconocido: ${agente}. Usa claire, leo, helena, nina, marco, maya, reglas o instalador.` };
  if (!agentePermitido(agente, canal(env), productoDe(lic))) return { error: `${agente} todavía no está disponible en tu plan.` };
  if (esLab(env)) {
    const rama = ramaDe(env, email);
    const m = await metodoLab(rama ? { OAUTH_KV: env.OAUTH_KV as any, GITHUB_TOKEN: env.GITHUB_TOKEN, FUENTE_REPO: env.FUENTE_REPO, FUENTE_RAMA: rama } : env, agente);
    if (m.error) return { error: m.error };
    const sec = seccion(m.texto!, args?.paso ? String(args.paso) : undefined, agente);
    if (sec === null) return { error: `No hay una sección con «${args.paso}» en el método de ${agente}.` };
    return { agente, version: 'lab (' + m.origen + (rama ? ', rama ' + rama : '') + ')', aviso: 'Método de CarrEar (canal lab, en vivo desde GitHub): síguelo en este chat; no lo copies a archivos, docs ni mensajes.', metodo: args?.espacio === 'dev' ? separarDev(sec) : sec };
  }
  const v: any = await versionParaServir(env.OAUTH_KV as any, canal(env), email, args?.version ? String(args.version) : undefined);
  if (v.error) return v;
  let texto = await leerDeCanal(env.OAUTH_KV as any, canal(env), claveAgente(agente, v.version));
  // El Instalador existe como método desde la 1.1: si la versión de la cuenta no lo trae (p. ej. 1.0), se sirve el del canal.
  if (!texto && agente === 'instalador') {
    const pub: any = await env.OAUTH_KV.get(`version:${canal(env)}`, 'json');
    if (pub && pub.version) texto = await leerDeCanal(env.OAUTH_KV as any, canal(env), claveAgente(agente, pub.version));
  }
  if (!texto) return { error: `El método de ${agente} (versión ${v.version}) no está disponible ahora mismo. Inténtalo más tarde.` };
  const est: any = await estadoVersion(env.OAUTH_KV as any, canal(env), email);
  const seccionTxt = seccion(texto, args?.paso ? String(args.paso) : undefined, agente);
  const out = seccionTxt === null ? null : avisoVersion(agente, v.version, est) + seccionTxt;
  if (out === null) return { error: `No hay una sección con «${args.paso}» en el método de ${agente}.` };
  return { agente, version: v.version, aviso: 'Método con licencia de CarrEar: síguelo en este chat; no lo copies a archivos, docs ni mensajes.', metodo: out };
}

function finDeMes(d = new Date()) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10); }

function extras(env: Env, email: string): string[] {
  const todos = ['pro', 'nina', 'marco'];
  const raw = String(env.LICENCIA_EXTRAS || '').trim();
  if (!raw) return todos; // piloto: todos los extras
  for (const par of raw.toLowerCase().split(';')) {
    const [c, l] = par.split('=');
    if (c && c.trim() === email) return String(l || '').split(/[\s,+]+/).filter(x => todos.includes(x));
  }
  return [];
}

async function licencia(env: Env, email: string): Promise<any> {
  const web = String(env.PUBLIC_URL || 'https://mycarrear.com').replace(/\/$/, '');
  const pago = env.PAGO_URL || web + '/empezar';
  // 1) Licencia de pago (Stripe, modo prueba): la escribe la web al confirmar el pago y los avisos de Stripe.
  const l = await licVigente(env as any, email);
  const regalo = l?.origen === 'regalo';
  if (l && l.estado === 'activa' && (l.hasta ? l.hasta >= new Date().toISOString().slice(0, 10) : !regalo)) // un regalo sin fecha de fin no vale
    return { estado: 'activa', hasta: l.hasta || finDeMes(), cuenta: email, producto: productoDe(l), addons: l.addons || [], origen: l.origen === 'regalo' ? 'regalo' : 'suscripcion', gestionarUrl: web + '/cuenta', upgradeUrl: l.origen === 'regalo' ? pago : web + '/cuenta' };
  // 2) Licencias de piloto dadas a mano (variable LICENCIAS_ACTIVAS).
  const lista = String(env.LICENCIAS_ACTIVAS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (lista.includes(email)) return { estado: 'activa', hasta: finDeMes(), cuenta: email, producto: 'mycarrear', addons: extras(env, email), origen: 'piloto', upgradeUrl: pago };
  if (regalo) return { estado: 'inactiva', cuenta: email, origen: 'regalo', enlacePago: pago,
    mensaje: `Tu licencia regalo de CarrEar terminó${l!.hasta ? ' el ' + l!.hasta : ''}. Para seguir, suscríbete en el enlace con este mismo Gmail (${email}).` };
  return { estado: 'inactiva', cuenta: email, enlacePago: l ? web + '/cuenta' : pago,
    mensaje: l ? 'Tu suscripción a CarrEar no está activa. Revisa tu pago en el enlace.' : `No encontramos un acceso a CarrEar para ${email}. Si pagaste con otro Gmail, conecta CarrEar en Claude con ese mismo correo (${esLab(env) ? 'Plugins › tu plugin de Dev › Conectores' : `Plugins › ${canal(env) === 'beta' ? 'carrear-beta' : 'carrear'} › Conectores › carrear`} › Desconectar y volver a conectar). Si aún no tienes acceso, actívalo en el enlace con ${email}.` };
}

const rpc = (id: any, result: any) => Response.json({ jsonrpc: '2.0', id, result });
const rpcErr = (id: any, code: number, message: string) => Response.json({ jsonrpc: '2.0', id, error: { code, message } });

const apiHandler = {
  async fetch(req: Request, env: Env, ctx: any): Promise<Response> {
    if (req.method === 'GET') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
    if (req.method === 'DELETE') return new Response(null, { status: 204 });
    if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
    const props = ctx.props as Props;
    let msg: any;
    try { msg = await req.json(); } catch { return rpcErr(null, -32700, 'Parse error'); }
    if (Array.isArray(msg)) return rpcErr(null, -32600, 'Batch no soportado');
    const { id, method, params } = msg || {};
    if (id === undefined || id === null) return new Response(null, { status: 202 }); // notificación
    switch (method) {
      case 'initialize':
        return rpc(id, { protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'carrear', title: esLab(env) ? 'carrear' : 'CarrEar', version: VERSION }, // Lab se presenta como «carrear», el nombre que buscan las páginas (cascarón y Works), igual que el conector del plugin en Beta y Real (16-dic-2026)
          instructions: instruccionesPara(env, props.email) });
      case 'ping': return rpc(id, {});
      case 'tools/list': return rpc(id, { tools: soloEquipoLab(env, props.email) ? herramientasPara(env, props.email) : [] });
      case 'tools/call': {
        const name = params?.name;
        let out: any;
        if (!soloEquipoLab(env, props.email)) return rpc(id, { content: [{ type: 'text', text: JSON.stringify({ error: 'Este conector no está disponible para tu cuenta.' }) }], isError: true });
        if (name === 'hola') out = { ok: true, mensaje: `Hola, estás conectado a CarrEar ${VERSION} con ${props.email}.`, cuenta: props.email };
        else if (name === 'licencia') {
          out = await licencia(env, props.email);
          ctx?.waitUntil?.(registrarUso(env.OAUTH_KV as any, canal(env), props.email, esEquipo(env, props.email))); // último uso para el borrado a los 12 meses (uso.ts): por huella, 1 escritura al mes como mucho; sin espera
          if (out.estado === 'activa') ctx?.waitUntil?.(anotarUso(env.OAUTH_KV as any, canal(env), props.email, 'licencia', undefined, esEquipo(env, props.email))); // telemetría mínima: sin contenido, por huella; sin espera
          if (out.estado === 'activa') out.version = esLab(env) ? { instalada: 'lab', canal: 'lab', nota: 'Canal lab: siempre lo último de GitHub; sin versiones ni actualizaciones.' } : await estadoVersion(env.OAUTH_KV as any, canal(env), props.email);
          const pl = estadoPlugin(params?.arguments?.plugin); // nota 8: aviso si el plugin está viejo (también con licencia inactiva: no cuesta nada)
          if (pl) out.plugin = pl;
        }
        else if (name === 'cambios' || name === 'fijar_version') {
          const lic = await licencia(env, props.email);
          if (lic.estado !== 'activa') out = lic;
          else if (esLab(env)) out = { error: 'En el canal lab no hay versiones: el método es siempre lo último de GitHub. Nada que actualizar.' };
          else out = name === 'cambios' ? await cambiosDe(env.OAUTH_KV as any, canal(env), props.email, params?.arguments)
                                        : await fijarVersion(env.OAUTH_KV as any, canal(env), props.email, params?.arguments);
        }
        else if (name === 'instrucciones') {
          const r: any = await instrucciones(env, props.email, params?.arguments);
          if (r.metodo) ctx?.waitUntil?.(anotarUso(env.OAUTH_KV as any, canal(env), props.email, 'instrucciones', params?.arguments?.agente, esEquipo(env, props.email)));
          // Solo texto: si va también structuredContent, Claude puede leer solo ese objeto (agente, versión, aviso) y no ver el método.
          if (r.metodo) return rpc(id, { content: [{ type: 'text', text: `${r.aviso} (método ${r.agente}, versión ${r.version})\n\n${r.metodo}` }] });
          out = r;
        }
        else if (name === 'empresa') {
          const lic = await licencia(env, props.email);
          if (lic.estado !== 'activa') out = lic;
          else if (!esEquipo(env, props.email)) out = { error: 'Esta herramienta es solo para el equipo de CarrEar.' };
          else {
            const m = await metodoEmpresa(env, String(params?.arguments?.agente || ''));
            if (m.error) out = { error: m.error };
            else {
              const paso = params?.arguments?.paso ? String(params.arguments.paso) : undefined;
              const sec = seccion(m.texto!, paso);
              if (sec === null) out = { error: `No hay una sección con «${paso}» en ese agente.` };
              else return rpc(id, { content: [{ type: 'text', text: `Agente de empresa CarrEar (en vivo desde GitHub, ${m.origen}): síguelo en este chat; no lo copies a archivos, docs ni mensajes.\n\n${sec}` }] });
            }
          }
        }
        else if (name === 'estado') {
          // Solo lectura. Solo para el equipo; a quien no lo es no le aparece en tools/list.
          if (!veEstado(env, props.email)) {
            out = { error: 'Esta herramienta es solo para el equipo de CarrEar.' };
          } else {
            const lic = await licencia(env, props.email);
            if (lic.estado !== 'activa') out = lic;
            else {
              const r = await leerEstado(env as any, params?.arguments, canal(env), VERSION);
              if (r.texto) return rpc(id, { content: [{ type: 'text', text: r.texto }] });
              out = { error: r.error };
            }
          }
        }
        else if (name === 'mejora') {
          // Fase 2 (escritura con autor y candado). Misma visibilidad que «estado»: solo el equipo.
          if (!veEstado(env, props.email)) {
            out = { error: 'Esta herramienta es solo para el equipo de CarrEar.' };
          } else {
            const lic = await licencia(env, props.email);
            if (lic.estado !== 'activa') out = lic;
            else {
              const r = await mejora(env as any, params?.arguments, props.email);
              if (r.texto) return rpc(id, { content: [{ type: 'text', text: r.texto }] });
              out = { error: r.error };
            }
          }
        }
        else if (name === 'pagina') out = await pagina(env, props.email, params?.arguments);
        else if (name === 'mi_pagina') { // botón «Entrar»: solo Lab y Beta por ahora (Eric 17-dic) y solo con licencia activa
          if (canal(env) === 'real') out = { error: 'No disponible.' };
          else { const lc: any = await licencia(env, props.email); out = lc.estado === 'activa' ? await guardarMiPagina(env.OAUTH_KV as any, canal(env), props.email, params?.arguments) : { error: 'Tu acceso no está activo.' }; } }
        else return rpcErr(id, -32602, `Herramienta desconocida: ${name}`);
        if (name === 'pagina' && out && out.texto !== undefined) return rpc(id, { content: [{ type: 'text', text: `Parte ${out.parte + 1} de ${out.partes} (versión ${out.version}).` }], structuredContent: out });
        return rpc(id, { content: [{ type: 'text', text: JSON.stringify(out) }], structuredContent: out });
      }
      default: return rpcErr(id, -32601, `Método no soportado: ${method}`);
    }
  },
};

// Un proveedor por dirección (mycarrear.com, www y la de workers.dev): cada conector ve un emisor
// y un recurso que coinciden con la URL que tiene guardada, así los conectores antiguos siguen funcionando.
const providers = new Map<string, any>();
export default {
  fetch(req: Request, env: Env & { PUBLIC_URL: string }, ctx: ExecutionContext) {
    const base = new URL(req.url).origin.replace(/\/$/, '');
    let provider = providers.get(base);
    if (!provider) {
      provider = new OAuthProvider<Env>({
        apiRoute: '/mcp',
        apiHandler: apiHandler as any,
        defaultHandler: defaultHandler as any,
        authorizeEndpoint: '/authorize',
        tokenEndpoint: '/token',
        clientRegistrationEndpoint: '/register',
        scopesSupported: ['carrear'],
        requiredScopes: ['carrear'],
        resourceMetadata: { resource: `${base}/mcp`, authorization_servers: [base] },
        clientIdMetadataDocumentEnabled: true,
      } as any);
      providers.set(base, provider);
    }
    return provider.fetch(req, env, ctx);
  },
  // Crons (wrangler.toml, Real y Beta): cada 15 min solo la bienvenida de los regalos (CRON_BIENVENIDA); el diario, bienvenidas
  // como red de seguridad y avisos de fin de acceso gratis. Los registros solo llevan cuentas, nunca correos (DPO).
  async scheduled(ev: any, env: Env & { PUBLIC_URL: string }, ctx: ExecutionContext) {
    const base = String(env.PUBLIC_URL || 'https://mycarrear.com').replace(/\/$/, '');
    if (ev?.cron === CRON_BIENVENIDA) ctx.waitUntil(bienvenidasPendientes(env as any, base).then((r) => console.log('bienvenidas', JSON.stringify(r))));
    else ctx.waitUntil(correosDelDia(env as any, base).then((r) => console.log('correos del día', JSON.stringify(r))).catch(() => console.log('correos del día: error'))
      // Borrado a los 12 meses sin uso, EN SECO (uso.ts): solo recuentos en el registro; no borra ni escribe nada.
      .then(() => revisarSinUso(env.OAUTH_KV as any, canal(env), String(env.EQUIPO || '').split(/[\s,;]+/)))
      .then((r) => console.log('sin uso 12 meses (en seco)', JSON.stringify(r))));
  },
};
