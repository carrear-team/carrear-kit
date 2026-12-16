// CarrEar · versiones por cliente (p-0322, decisiones D1–D5 de Eric, 1-dic-2026).
// Cada licencia apunta a una versión del método. El conector sirve esa versión y solo el actualizador la cambia, con el sí del cliente.
//
// Claves del KV (todas las escribe Eric con el script de subida, salvo «ver:<correo>», que escribe el conector):
//   version:<canal>              {"version":"1.0","novedades":"…","publicada":"2026-12-08","plazoDias":30,"para":"todos"|["correo",…],"porDefecto":"0.2"}
//   metodo:<version>:<agente>    texto del método de esa versión (agente = nombre en la fuente: claire, leo, helena, nina, marco-team, maya)
//   metodo:<agente>              método antiguo (0.x), el que se servía antes de las versiones; se usa para la versión «0.2»
//   cambios:<version>            {"reglas":"csv","tareas":"csv","config":"csv","novedades":"md"}
// Canales separados (16-dic-2026). Real lee y escribe SOLO las claves de arriba, como siempre. Beta tiene las suyas con el canal
// detrás del tipo (metodo:beta:<version>:<agente>, cambios:beta:<version>, ver:beta:<correo>), igual que las licencias (lic:beta:).
// Si Beta no tiene la suya, lee la de Real; nunca al revés. Vuelta atrás en Beta: borrar la clave «…:beta:…».
//   ver:<correo>                 {"instalada":"0.2","anterior":null,"cambiadaEn":null,"vistaEn":{"1.0":"2026-12-08"}}

export interface KV { get(k: string, t?: any): Promise<any>; put(k: string, v: string): Promise<void>; }

export const LEGADO = '0.2';
export const VUELTA_ATRAS_DIAS = 7;
const DIA = 86400000;

// Nombre que pide el cliente → nombre del agente en la fuente, por versión.
export function claveAgente(agente: string, version: string): string {
  if (version === LEGADO) return 'metodo:' + agente;
  const fuente = agente === 'marco' ? 'marco-team' : agente;
  return `metodo:${version}:${fuente}`;
}

export function cmpVersion(a: string, b: string): number {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// Clave propia del canal: en Real, la de siempre; en los demás, «tipo:<canal>:resto».
export function claveCanal(canal: string, clave: string): string {
  return canal === 'real' ? clave : clave.replace(':', `:${canal}:`);
}
// Lee la clave del canal y, si no existe, la de Real. Real no mira nunca las de otro canal.
export async function leerDeCanal(kv: KV, canal: string, clave: string, t?: any): Promise<any> {
  if (canal !== 'real') {
    const propia = await kv.get(claveCanal(canal, clave), t);
    if (propia !== null && propia !== undefined) return propia;
  }
  return kv.get(clave, t);
}

const hoy = (now: Date) => now.toISOString().slice(0, 10);
const sumaDias = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DIA).toISOString().slice(0, 10);

export async function leerPublicada(kv: KV, canal: string) {
  return ((await kv.get('version:' + canal, 'json')) as any) || null;
}

export async function leerVer(kv: KV, canal: string, email: string, pub: any) {
  const v = ((await leerDeCanal(kv, canal, 'ver:' + email, 'json')) as any) || null;
  if (v && v.instalada) return v;
  return { instalada: (pub && pub.porDefecto) || LEGADO, anterior: null, cambiadaEn: null, vistaEn: {} };
}

function elegible(pub: any, email: string) {
  if (!pub || !pub.version) return false;
  if (!pub.para || pub.para === 'todos') return true;
  return Array.isArray(pub.para) && pub.para.map((x: string) => String(x).toLowerCase()).includes(email);
}

// Lo que «licencia» añade: qué versión tiene, si hay otra disponible, desde cuándo y hasta cuándo puede posponerla.
export async function estadoVersion(kv: KV, canal: string, email: string, now = new Date()) {
  const pub = await leerPublicada(kv, canal);
  const ver = await leerVer(kv, canal, email, pub);
  const out: any = { instalada: ver.instalada, canal };
  if (elegible(pub, email) && cmpVersion(pub.version, ver.instalada) > 0) {
    const vista = (ver.vistaEn && ver.vistaEn[pub.version]) || hoy(now);
    if (!ver.vistaEn || !ver.vistaEn[pub.version]) {
      ver.vistaEn = { ...(ver.vistaEn || {}), [pub.version]: vista };
      await kv.put(claveCanal(canal, 'ver:' + email), JSON.stringify(ver));
    }
    const limite = sumaDias(vista, Number(pub.plazoDias ?? 30));
    out.disponible = pub.version;
    out.novedades = pub.novedades || '';
    out.fechaLimite = limite;
    out.vencida = hoy(now) > limite;
    out.queHacer = out.vencida
      ? 'El plazo para posponer terminó: la actualización se hace al empezar este chat (Claire te guía). Toma unos 10 minutos.'
      : 'Claire te la ofrece al abrir el chat; los demás agentes lo mencionan en una línea. Para instalarla: dile a Claire «actualiza».';
  }
  if (ver.anterior && ver.cambiadaEn && Date.parse(ver.cambiadaEn) + VUELTA_ATRAS_DIAS * DIA > now.getTime()) {
    out.puedeVolverA = ver.anterior;
    out.vueltaAtrasHasta = new Date(Date.parse(ver.cambiadaEn) + VUELTA_ATRAS_DIAS * DIA).toISOString().slice(0, 10);
  }
  return out;
}

// Qué versión del método se le puede servir: la instalada, o la disponible solo si se pide expresamente (para el actualizador).
export async function versionParaServir(kv: KV, canal: string, email: string, pedida?: string) {
  const pub = await leerPublicada(kv, canal);
  const ver = await leerVer(kv, canal, email, pub);
  if (!pedida || pedida === ver.instalada) return { version: ver.instalada };
  if (elegible(pub, email) && pedida === pub.version) return { version: pedida };
  return { error: `La versión ${pedida} no está disponible para esta cuenta. Tienes la ${ver.instalada}.` };
}

// Cambiar el puntero: solo a la disponible (actualizar) o a la anterior dentro de los 7 días (volver atrás). Requiere el sí del cliente.
export async function fijarVersion(kv: KV, canal: string, email: string, args: any, now = new Date()) {
  if (args?.confirmado !== true) return { error: 'Falta el sí del usuario en este chat (confirmado: true). No cambies la versión sin él.' };
  const destino = String(args?.version || '');
  const pub = await leerPublicada(kv, canal);
  const ver = await leerVer(kv, canal, email, pub);
  const est = await estadoVersion(kv, canal, email, now);
  const esActualizar = est.disponible && destino === est.disponible;
  const esVolver = est.puedeVolverA && destino === est.puedeVolverA;
  if (!esActualizar && !esVolver) {
    return { error: `No se puede pasar a ${destino}. Instalada: ${ver.instalada}` + (est.disponible ? `; disponible: ${est.disponible}` : '') + (est.puedeVolverA ? `; puedes volver a ${est.puedeVolverA} hasta el ${est.vueltaAtrasHasta}` : '') + '.' };
  }
  const nuevo = {
    ...ver,
    instalada: destino,
    anterior: esActualizar ? ver.instalada : null,
    cambiadaEn: now.toISOString(),
    historial: [...(ver.historial || []), { de: ver.instalada, a: destino, en: now.toISOString(), motivo: esActualizar ? 'actualizar' : 'volver' }].slice(-20),
  };
  await kv.put(claveCanal(canal, 'ver:' + email), JSON.stringify(nuevo));
  return { ok: true, instalada: destino, anterior: nuevo.anterior, mensaje: esActualizar ? `Listo: desde ahora tus agentes trabajan con la versión ${destino}. Puedes volver a la ${nuevo.anterior} durante ${VUELTA_ATRAS_DIAS} días.` : `Listo: volviste a la versión ${destino}.` };
}

export async function cambiosDe(kv: KV, canal: string, email: string, args: any) {
  const est = await estadoVersion(kv, canal, email);
  const v = String(args?.version || est.disponible || '');
  if (!v) return { error: 'No hay ninguna versión nueva disponible para esta cuenta.' };
  if (v !== est.disponible && v !== est.instalada) return { error: `La versión ${v} no está disponible para esta cuenta.` };
  const c = (await leerDeCanal(kv, canal, 'cambios:' + v, 'json')) as any;
  if (!c) return { error: `Los cambios de la versión ${v} no están disponibles ahora mismo.` };
  const parte = String(args?.parte || '');
  if (parte) {
    if (!(parte in c)) return { error: `Parte desconocida: ${parte}. Usa procedimiento, reglas, tareas, config o novedades.` };
    return { version: v, parte, texto: c[parte] };
  }
  return { version: v, partes: Object.keys(c), novedades: c.novedades || '' };
}

// Parche 4-dic-2026: los métodos 0.x (LEGADO) no traen el aviso de versión nueva. El conector lo antepone al método servido,
// para que el cliente se entere al abrir cualquier chat aunque su método sea el antiguo. Los métodos ≥ 1.0 ya lo traen.
export function avisoVersion(agente: string, servida: string, est: any): string {
  if (servida !== LEGADO || !est || !est.disponible) return '';
  if (agente === 'instalador') return ''; // #49 (carrear-fuente): el Instalador resuelve la versión en su paso 0b; nunca «dile a Claire "actualiza"» al instalar desde cero
  const v = est.disponible, nov = est.novedades ? ` ${est.novedades}` : '';
  const venc = est.vencida ? ' El plazo para posponer terminó: se instala al empezar este chat.' : ` Puede posponerla hasta el ${est.fechaLimite}.`;
  if (agente !== 'claire') {
    return `## AVISO DE VERSIÓN NUEVA (lo pone el conector; va antes que todo el método)\nAl final de tu primera respuesta de este chat añade una sola línea: «Hay una versión nueva de tu equipo (v${v}); cuando quieras, dile a Claire "actualiza"».${est.vencida ? ' Añade: «el plazo terminó: se instala al abrir a Claire».' : ''} No la instales tú.\n\n`;
  }
  return `## AVISO DE VERSIÓN NUEVA (lo pone el conector; va antes que todo el método)
Hay una versión nueva del equipo para esta cuenta: v${v}.${nov}${venc}
1. Tras el saludo y antes de lo demás (una vez al día como mucho): «Hay una versión nueva de tu equipo (v${v}):${nov} Son unos 10–15 minutos: te haré pocas preguntas, por bloques y con sugerencia. ¿La instalamos ahora o te lo recuerdo?».
2. Si dice que sí (o si el plazo terminó): «Te paso con el Instalador». Llama a la herramienta «cambios» del conector con parte «procedimiento» y síguelo de principio a fin en este chat. No decides tú sobre sus reglas: lo hace el procedimiento.
3. Si dice «después»: recuérdalo dentro de 7 días; en los 3 últimos días antes de la fecha límite, cada día.
4. En una tarea programada (nadie contesta): deja un pendiente «te necesitan» (Instalar v${v} · 10–15 min · fecha límite) en su página, uno solo por versión. Nunca por correo.
5. Si trae «puedeVolverA» y pide volver a la versión anterior: sigue la parte «Volver atrás» del mismo procedimiento.

`;
}
