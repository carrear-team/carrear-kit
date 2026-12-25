import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerEstado, estadoVisible, lineaEquipo, CACHE_S } from '../src/estado.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const ttl = new Map<string, number | undefined>();
  return { m, ttl, async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string, o?: any) { m.set(k, v); ttl.set(k, o?.expirationTtl); } };
}
const REG = { version: 1, mejoras: {
  'm-a': { id: 'm-a', titulo: 'Aprobada uno', estado: 'aprobada', creada: '2026-12-01T10:00:00Z', por: 'x@y.z', candado: { cuenta: 'x@y.z', agente: 'CTO', desde: '2026-12-08T10:00:00Z', hasta: '2026-12-10T10:00:00Z' }, firmas: { DPO: { ok: true, cuenta: 'x@y.z', at: '2026-12-02T10:00:00Z' } }, historial: [] },
  'm-b': { id: 'm-b', titulo: 'Hecha reciente', estado: 'hecha', creada: '2026-11-01T10:00:00Z', por: 'x@y.z', candado: null, firmas: {}, historial: [{ at: '2026-12-07T10:00:00Z', cuenta: 'x@y.z', tipo: 'hecha' }] },
  'm-c': { id: 'm-c', titulo: 'Hecha vieja', estado: 'hecha', creada: '2026-10-01T10:00:00Z', por: 'x@y.z', candado: null, firmas: {}, historial: [{ at: '2026-10-07T10:00:00Z', cuenta: 'x@y.z', tipo: 'hecha' }] } } };
const LIB = JSON.stringify({ content: Buffer.from(JSON.stringify(REG)).toString('base64'), sha: 's' });
const ET = { ESTADO_TOKEN: 't' };
const HU = JSON.stringify({ leo: 'a'.repeat(64), claire: 'b'.repeat(64) });
const VER = '# Versiones de la fuente única\n| v1.0 |';
function gh(files: Record<string, string | null>, log: string[] = []) {
  return (async (u: string, o: any) => {
    log.push(u); assert.equal(o.headers.Authorization, 'Bearer t');
    const ruta = decodeURIComponent(u.split('/contents/')[1].split('?')[0]);
    const v = files[ruta];
    return v === undefined || v === null ? new Response('Not Found', { status: 404 }) : new Response(v, { status: 200 });
  }) as any;
}
const NOW = new Date('2026-12-08T15:00:00Z');

test('visibilidad: solo el equipo, en cualquier canal', () => {
  assert.equal(estadoVisible('lab', true), true);
  assert.equal(estadoVisible('beta', true), true);
  assert.equal(estadoVisible('real', true), true);
  assert.equal(estadoVisible('lab', false), false);
  assert.equal(estadoVisible('real', false), false);
});

test('línea de instructions: vacía fuera del equipo; con «estado» también en real', () => {
  assert.equal(lineaEquipo('lab', false), '');
  assert.match(lineaEquipo('lab', true), /«empresa».*nunca se buscan en skills.*«estado»/);
  const real = lineaEquipo('real', true);
  assert.match(real, /«empresa»/); assert.match(real, /«estado»/);
});

test('todo: liberaciones + versiones del KV + huellas + VERSIONES.md, y cachea 60 s', async () => {
  const K = kv({ 'version:beta': { version: '1.1', publicada: '2026-12-08', para: 'todos', porDefecto: '1.0', plazoDias: 30 }, 'version:real': { version: '1.0', para: ['x@y.z'], porDefecto: '0.2' } });
  const log: string[] = [];
  const r = await leerEstado({ OAUTH_KV: K, GITHUB_TOKEN: 't', ...ET }, {}, 'lab', '0.7.0', gh({ 'mejoras.json': LIB, 'salida/huellas.json': HU, 'VERSIONES.md': VER }, log), NOW);
  assert.ok(r.texto);
  assert.match(r.texto!, /### aprobada \(1\)\n- `m-a` · Aprobada uno · 🔒 CTO hasta 2026-12-10 · firmas: DPO ✓/);
  assert.match(r.texto!, /### hecha \(2; últimos 14 días: 1\)\n- `m-b`/); assert.doesNotMatch(r.texto!, /m-c/);
  assert.match(r.texto!, /\*\*beta\*\*: versión \*\*1\.1\*\* publicada el 2026-12-08 · para: todos/);
  assert.match(r.texto!, /\*\*real\*\*: versión \*\*1\.0\*\* · para: 1 cuenta\(s\) concretas/);
  assert.doesNotMatch(r.texto!, /x@y\.z/); // nunca correos
  assert.match(r.texto!, /\| claire \| `bbbbbbbbbbbb` \|/);
  assert.match(r.texto!, /## VERSIONES\.md/);
  assert.ok(log.every((u) => /carrear-team\/carrear-fuente\/contents\/.+\?ref=main$/.test(u) || /carrear-team\/carrear-estado\/contents\/mejoras(-archivo)?\.json$/.test(u)));
  assert.ok(!log.some((u) => /estado\/liberaciones\.md/.test(u))); // la foto vieja ya no se lee
  assert.equal(K.ttl.get('estado:cache:lab:todo'), CACHE_S);
  // segunda llamada dentro de 60 s: no toca GitHub
  const r2 = await leerEstado({ OAUTH_KV: K, GITHUB_TOKEN: 't', ...ET }, { que: 'todo' }, 'lab', '0.7.0', (async () => { throw new Error('no debe llamar'); }) as any, new Date(NOW.getTime() + 30000));
  assert.equal(r2.texto, r.texto);
  // otro canal (el KV es compartido): no reusa la caché de lab
  const log3: string[] = [];
  const r3 = await leerEstado({ OAUTH_KV: K, GITHUB_TOKEN: 't', ...ET }, { que: 'todo' }, 'real', '0.7.0', gh({ 'mejoras.json': LIB, 'salida/huellas.json': HU, 'VERSIONES.md': VER }, log3), new Date(NOW.getTime() + 30000));
  assert.ok(log3.length > 0); assert.match(r3.texto!, /canal real/);
});

test('liberaciones: solo lee el registro «mejora»; sin VERSIONES.md no falla', async () => {
  const log: string[] = [];
  const r = await leerEstado({ OAUTH_KV: kv(), GITHUB_TOKEN: 't', ...ET }, { que: 'liberaciones' }, 'beta', '0.7.0', gh({ 'mejoras.json': LIB }, log), NOW);
  assert.match(r.texto!, /registro «mejora», por etapa/); assert.equal(log.length, 3); // liberaciones + archivo de cerradas (25-dic, 404 aquí) + versión de las reglas (17-dic)
  const v = await leerEstado({ OAUTH_KV: kv(), GITHUB_TOKEN: 't' }, { que: 'versiones' }, 'beta', '0.7.0', gh({ 'salida/huellas.json': HU }), NOW);
  assert.match(v.texto!, /sin versión publicada/); assert.doesNotMatch(v.texto!, /## VERSIONES\.md/);
});

test('caché caducada vuelve a GitHub; sin token: error claro; «que» inválido', async () => {
  const K = kv({ 'estado:cache:lab:liberaciones': { at: '2026-12-08T14:00:00Z', texto: 'viejo' } });
  const r = await leerEstado({ OAUTH_KV: K, GITHUB_TOKEN: 't', ...ET }, { que: 'liberaciones' }, 'lab', '0.7.0', gh({ 'mejoras.json': LIB }), NOW);
  assert.match(r.texto!, /m-a/);
  const sinReg = await leerEstado({ OAUTH_KV: kv(), GITHUB_TOKEN: 't' }, { que: 'liberaciones' }, 'lab', '0.7.0', gh({}), NOW);
  assert.match(sinReg.texto!, /Usa «mejora» › listar/);
  const s = await leerEstado({ OAUTH_KV: kv() }, {}, 'lab', '0.7.0', (async () => { throw new Error('no'); }) as any, NOW);
  assert.match(s.error!, /Falta el token/);
  const q = await leerEstado({ OAUTH_KV: kv(), GITHUB_TOKEN: 't' }, { que: 'x' }, 'lab', '0.7.0', (async () => { throw new Error('no'); }) as any, NOW);
  assert.match(q.error!, /desconocido/);
});

test('GitHub caído: error, no cachea', async () => {
  const K = kv();
  const r = await leerEstado({ OAUTH_KV: K, GITHUB_TOKEN: 't', ...ET }, {}, 'lab', '0.7.0', (async () => new Response('x', { status: 502 })) as any, NOW);
  assert.match(r.error!, /GitHub 502/); assert.equal(K.m.size, 0);
});

test('versionReglas: lee la versión de la cabecera y pide recargar (m-20261217-candado-despliegue-y-recarga-reglas)', async () => {
  const { versionReglas } = await import('../src/estado.ts');
  const l = versionReglas('---\nname: x\n---\n\n# Reglas comunes de CarrEar · v1.17 (17-dic-2026)\nFuente única.');
  assert.match(l, /v1\.17 \(17-dic-2026\)/); assert.match(l, /recarga «reglas»/);
  assert.match(versionReglas(null), /no pude leer/);
});

test('uso: agregado de la telemetría del canal, fuera de «todo»', async () => {
  const K: any = kv({ 'tel:beta:2026-12-08:abc123abc123abc123abc123': '1' });
  K.list = async ({ prefix }: any) => ({ keys: [...K.m.keys()].filter((k: string) => k.startsWith(prefix)).map((name: string) => ({ name, metadata: { l: 1, a: ['claire'] } })), list_complete: true });
  const r = await leerEstado({ OAUTH_KV: K, GITHUB_TOKEN: 't' }, { que: 'uso' }, 'beta', '0.8.6', gh({}), NOW);
  assert.match(r.texto!, /## Uso de probadores/); assert.match(r.texto!, /claire 1/); assert.doesNotMatch(r.texto!, /abc123/);
  const t = await leerEstado({ OAUTH_KV: kv(), GITHUB_TOKEN: 't', ESTADO_TOKEN: 't' }, { que: 'todo' }, 'beta', '0.8.6', gh({ 'mejoras.json': LIB }), NOW);
  assert.doesNotMatch(t.texto!, /Uso de probadores/);
});

