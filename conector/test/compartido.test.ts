import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mejora, sensible, CANDADO_H } from '../src/compartido.ts';

// GitHub falso: un archivo con sha; PUT exige el sha vigente (409 si no) o 422 si se crea y ya existe.
function gh() {
  const st: { content: string | null; sha: number; puts: number; conflictoUnaVez: boolean } = { content: null, sha: 0, puts: 0, conflictoUnaVez: false };
  const f = (async (u: string, o: any = {}) => {
    assert.match(u, /repos\/carrear-team\/carrear-estado\/contents\/mejoras\.json$/);
    assert.equal(o.headers.Authorization, 'Bearer w');
    if (!o.method || o.method === 'GET') return st.content === null ? new Response('nf', { status: 404 }) : Response.json({ content: Buffer.from(st.content, 'utf8').toString('base64'), sha: 's' + st.sha });
    const b = JSON.parse(o.body); st.puts++;
    if (st.conflictoUnaVez) { st.conflictoUnaVez = false; st.sha++; return new Response('conflict', { status: 409 }); }
    if (st.content === null && b.sha) return new Response('x', { status: 409 });
    if (st.content !== null && b.sha !== 's' + st.sha) return new Response('conflict', { status: st.content && !b.sha ? 422 : 409 });
    st.content = new TextDecoder().decode(Uint8Array.from(atob(b.content), (c) => c.charCodeAt(0))); st.sha++;
    return Response.json({});
  }) as any;
  return { st, f, doc: () => JSON.parse(st.content!) };
}
const ENV = { ESTADO_TOKEN: 'w', DECISORES: 'eric@x.com' };
const T0 = new Date('2026-12-09T12:00:00Z');
const A = 'ana@x.com', B = 'bob@x.com', ERIC = 'eric@x.com';

test('filtro sensible: correo, teléfono, IBAN, importe; texto normal pasa', () => {
  assert.equal(sensible('escríbele a ana@x.com'), 'un correo');
  assert.equal(sensible('llama al +33 6 12 34 56 78'), 'un teléfono o número largo');
  assert.equal(sensible('FR76 3000 6000 0112 3456 7890 189'), 'un teléfono o número largo');
  assert.equal(sensible('cuesta 300 €'), 'un importe');
  assert.equal(sensible('EUR 40'), 'un importe');
  assert.equal(sensible('P-0067 pide la firma de p-0341 en la 1.1 (commit b8d1f38)'), null);
});

test('sin token: error claro, no toca GitHub', async () => {
  const r = await mejora({}, { accion: 'listar' }, A, (() => { throw new Error('no'); }) as any, T0);
  assert.match(r.error!, /ESTADO_TOKEN/);
});

test('pedir → comentar → firmar → ver, cada escritura con su autor', async () => {
  const g = gh();
  let r = await mejora(ENV, { accion: 'pedir', titulo: 'Firmas desde cualquier cuenta', texto: 'ver doc de arquitectura', agente: 'CTO' }, A, g.f, T0);
  assert.match(r.texto!, /m-20261209-firmas-desde-cualquier-cuenta/);
  const id = 'm-20261209-firmas-desde-cualquier-cuenta';
  r = await mejora(ENV, { accion: 'pedir', titulo: 'Firmas desde cualquier cuenta' }, B, g.f, T0);
  assert.match(r.error!, /Ya existe/);
  await mejora(ENV, { accion: 'comentar', id, texto: 'ojo con el candado' }, B, g.f, T0);
  r = await mejora(ENV, { accion: 'firmar', id, ok: true }, B, g.f, T0);
  assert.match(r.error!, /agente/);
  await mejora(ENV, { accion: 'firmar', id, agente: 'Arquitecto', ok: true, texto: 'encaja' }, B, g.f, T0);
  const m = g.doc().mejoras[id];
  assert.equal(m.por, A);
  assert.deepEqual(m.historial.map((e: any) => [e.cuenta, e.tipo]), [[A, 'pedido'], [B, 'comentario'], [B, 'firma ✓']]);
  assert.equal(m.firmas.Arquitecto.cuenta, B);
  r = await mejora(ENV, { accion: 'ver', id }, A, g.f, T0);
  assert.match(r.texto!, /Arquitecto ✓/); assert.match(r.texto!, /bob@x\.com/);
});

test('rechaza textos sensibles y no escribe', async () => {
  const g = gh();
  const r = await mejora(ENV, { accion: 'pedir', titulo: 'Contactar a ana@x.com' }, A, g.f, T0);
  assert.match(r.error!, /correo/); assert.equal(g.st.puts, 0);
});

test('decidir: solo DECISORES', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-x', titulo: 'X' }, A, g.f, T0);
  let r = await mejora(ENV, { accion: 'decidir', id: 'm-x', decision: 'aprobada' }, A, g.f, T0);
  assert.match(r.error!, /Solo Eric/);
  r = await mejora(ENV, { accion: 'decidir', id: 'm-x', decision: 'aprobada' }, ERIC, g.f, T0);
  assert.match(r.texto!, /aprobada/); assert.equal(g.doc().mejoras['m-x'].estado, 'aprobada');
});

test('candado: una cuenta a la vez, renovar, soltar, caducar, terminar', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-c', titulo: 'C' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-c', decision: 'aprobada' }, ERIC, g.f, T0);
  let r = await mejora(ENV, { accion: 'tomar', id: 'm-c', agente: 'CTO' }, A, g.f, T0);
  assert.match(r.texto!, /Tomado/); assert.equal(g.doc().mejoras['m-c'].estado, 'en construcción');
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, B, g.f, T0);
  assert.match(r.error!, /🔒.*ana@x\.com.*No la toques/);
  r = await mejora(ENV, { accion: 'soltar', id: 'm-c' }, B, g.f, T0);
  assert.match(r.error!, /Solo ana@x\.com/);
  r = await mejora(ENV, { accion: 'terminar', id: 'm-c', texto: 'PR #9' }, B, g.f, T0);
  assert.match(r.error!, /Solo ana@x\.com/);
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, A, g.f, new Date(T0.getTime() + 3600e3));
  assert.match(r.texto!, /Renovado/);
  // caduca: otra cuenta puede tomarla pasadas 48 h sin renovar
  const tarde = new Date(T0.getTime() + (CANDADO_H + 2) * 3600e3);
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, B, g.f, tarde);
  assert.match(r.texto!, /Tomado/);
  r = await mejora(ENV, { accion: 'terminar', id: 'm-c' }, B, g.f, tarde);
  assert.match(r.error!, /evidencia/);
  r = await mejora(ENV, { accion: 'terminar', id: 'm-c', texto: 'carrear-kit PR #12' }, B, g.f, tarde);
  assert.match(r.texto!, /hecha/);
  const m = g.doc().mejoras['m-c'];
  assert.equal(m.estado, 'hecha'); assert.equal(m.candado, null);
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, A, g.f, tarde);
  assert.match(r.error!, /hecha/);
});

test('Eric puede soltar el candado de otro', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-e', titulo: 'E' }, A, g.f, T0);
  await mejora(ENV, { accion: 'tomar', id: 'm-e' }, A, g.f, T0);
  const r = await mejora(ENV, { accion: 'soltar', id: 'm-e', texto: 'la retomo yo' }, ERIC, g.f, T0);
  assert.match(r.texto!, /soltado/);
});

test('conflicto de escritura: relee y reintenta sin perder el cambio', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-r', titulo: 'R' }, A, g.f, T0);
  g.st.conflictoUnaVez = true;
  const r = await mejora(ENV, { accion: 'comentar', id: 'm-r', texto: 'hola' }, B, g.f, T0);
  assert.match(r.texto!, /Comentario guardado/);
  assert.equal(g.doc().mejoras['m-r'].historial.length, 2);
});

test('listar con filtro', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-1', titulo: 'Uno' }, A, g.f, T0);
  await mejora(ENV, { accion: 'pedir', id: 'm-2', titulo: 'Dos' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-2', decision: 'aparcada' }, ERIC, g.f, T0);
  let r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.texto!, /Mejoras \(2\)/);
  r = await mejora(ENV, { accion: 'listar', estado: 'abierta' }, B, g.f, T0);
  assert.match(r.texto!, /Uno/); assert.doesNotMatch(r.texto!, /Dos/);
});

test('archivo grande (más de 1 MB): escribir no revienta la pila (incidencia 16-dic)', async () => {
  const g = gh();
  const mejoras: any = {};
  for (let i = 0; i < 400; i++) mejoras['m-' + i] = { id: 'm-' + i, titulo: 'Mejora ' + i, estado: 'abierta', creada: T0.toISOString(), por: A, candado: null, firmas: {}, historial: Array.from({ length: 6 }, () => ({ at: T0.toISOString(), cuenta: A, tipo: 'comentario', texto: 'ñ'.repeat(400) })) };
  g.st.content = JSON.stringify({ version: 1, mejoras }, null, 2) + '\n';
  assert.ok(g.st.content.length > 1_000_000);
  const r = await mejora(ENV, { accion: 'comentar', id: 'm-7', texto: 'sigue funcionando con acentos: ñ é ü' }, B, g.f, T0);
  assert.equal(r.error, undefined);
  assert.match(r.texto!, /Comentario guardado en m-7/);
  assert.equal(g.doc().mejoras['m-7'].historial.at(-1).texto, 'sigue funcionando con acentos: ñ é ü');
  assert.equal(Object.keys(g.doc().mejoras).length, 400);
});

test('pipeline por etapas: aprobar → por construir, terminar → probándose en Lab, etapa con evidencia, listar por etapa', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-pipe', titulo: 'Pipe' }, A, g.f, T0);
  let r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'por construir', texto: 'x' }, A, g.f, T0);
  assert.match(r.error!, /abierta: no tiene etapa/);
  await mejora(ENV, { accion: 'decidir', id: 'm-pipe', decision: 'aprobada' }, ERIC, g.f, T0);
  assert.equal(g.doc().mejoras['m-pipe'].etapa, 'por construir');
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'lista para Beta', texto: 'PR 1' }, A, g.f, T0);
  assert.match(r.error!, /termínala/);
  await mejora(ENV, { accion: 'tomar', id: 'm-pipe' }, A, g.f, T0);
  await mejora(ENV, { accion: 'terminar', id: 'm-pipe', texto: 'PR 1 fusionada' }, A, g.f, T0);
  assert.equal(g.doc().mejoras['m-pipe'].etapa, 'probándose en Lab');
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'lista para beta' }, B, g.f, T0);
  assert.match(r.error!, /evidencia/);
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'Lista para Beta', texto: 'probada en Lab' }, B, g.f, T0);
  assert.match(r.texto!, /probándose en Lab → lista para Beta/);
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'a la luna', texto: 'x' }, B, g.f, T0);
  assert.match(r.error!, /debe ser una de/);
  r = await mejora(ENV, { accion: 'listar', etapa: 'lista para Beta' }, B, g.f, T0);
  assert.match(r.texto!, /m-pipe.*etapa: lista para Beta/);
  r = await mejora(ENV, { accion: 'listar', etapa: 'en Real' }, B, g.f, T0);
  assert.match(r.texto!, /No hay mejoras en la etapa «en Real»/);
  assert.match(g.doc().mejoras['m-pipe'].historial.at(-1).tipo, /^etapa: probándose en Lab → lista para Beta$/);
});

test('estado › liberaciones: tabla del pipeline y hechas viejas sin etapa', async () => {
  const { porEtapa } = await import('../src/compartido.ts');
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-a', titulo: 'A' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-a', decision: 'aprobada' }, ERIC, g.f, T0);
  await mejora(ENV, { accion: 'pedir', id: 'm-b', titulo: 'B' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-b', decision: 'aprobada' }, ERIC, g.f, T0);
  await mejora(ENV, { accion: 'tomar', id: 'm-b' }, A, g.f, T0);
  await mejora(ENV, { accion: 'terminar', id: 'm-b', texto: 'PR 2' }, A, g.f, T0);
  const d = g.doc(); d.mejoras['m-vieja'] = { ...d.mejoras['m-b'], id: 'm-vieja', titulo: 'Vieja' }; delete d.mejoras['m-vieja'].etapa; g.st.content = JSON.stringify(d);
  const txt = await porEtapa(ENV as any, g.f, T0);
  assert.match(txt, /\| por construir \| probándose en Lab \| lista para Beta \| probándose en Beta \| lista para Real \| en Real \|/);
  assert.match(txt, /\| 1 \| 1 \| 0 \| 0 \| 0 \| 0 \|/);
  assert.match(txt, /### probándose en Lab \(1\)\n- `m-b`/);
  assert.match(txt, /hechas sin etapa.*\(1\)[^\n]*\n- `m-vieja`/);
});
