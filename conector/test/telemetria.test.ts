import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anotarUso, resumenUso, huellaTel, TEL_TTL_S, TEL_MAX_DIA } from '../src/telemetria.ts';
// @ts-ignore
import { huella as huellaScript, clavesDe } from '../scripts/telemetria-oposicion.mjs';

function kv() {
  const m = new Map<string, string>(); const meta = new Map<string, any>(); const ttl = new Map<string, number | undefined>(); let puts = 0;
  return { m, meta, ttl, get puts() { return puts; },
    async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; },
    async getWithMetadata(k: string) { return { value: m.has(k) ? m.get(k) : null, metadata: meta.get(k) ?? null }; },
    async put(k: string, v: string, o?: any) { puts++; m.set(k, v); ttl.set(k, o?.expirationTtl); if (o?.metadata) meta.set(k, o.metadata); },
    async list({ prefix }: any) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, metadata: meta.get(name) })), list_complete: true }; } };
}
const NOW = new Date('2026-12-18T10:00:00Z');

test('anota por huella, nunca el correo; caduca a los 365 días; no repite escrituras', async () => {
  const K = kv();
  assert.equal(await anotarUso(K, 'real', 'Ana@X.com', 'licencia', undefined, false, NOW), true);
  assert.equal(await anotarUso(K, 'real', 'ana@x.com', 'licencia', undefined, false, NOW), false); // ya estaba: no escribe
  assert.equal(await anotarUso(K, 'real', 'ana@x.com', 'instrucciones', 'claire', false, NOW), true);
  assert.equal(await anotarUso(K, 'real', 'ana@x.com', 'instrucciones', 'claire', false, NOW), false);
  assert.equal(K.puts, 4); // 2 anotaciones + 2 del cupo
  const clave = `tel:real:2026-12-18:${await huellaTel('ana@x.com')}`;
  assert.deepEqual(K.meta.get(clave), { l: 1, a: ['claire'] }); assert.equal(K.m.get(clave), '1');
  assert.equal(K.ttl.get(clave), TEL_TTL_S);
  assert.ok(![...K.m.keys(), ...K.m.values()].some((x) => /ana|x\.com/i.test(x)));
});

test('no anota: lab, equipo, agente fuera de la lista ni texto libre', async () => {
  const K = kv();
  assert.equal(await anotarUso(K, 'lab', 'a@x.com', 'licencia', undefined, false, NOW), false);
  assert.equal(await anotarUso(K, 'beta', 'a@x.com', 'licencia', undefined, true, NOW), false);
  assert.equal(await anotarUso(K, 'beta', 'a@x.com', 'instrucciones', 'mi diario secreto', false, NOW), false);
  assert.equal(K.m.size, 0);
});

test('un KV que falla nunca rompe la llamada', async () => {
  const roto: any = { async get() { throw new Error('kv'); }, async put() { throw new Error('kv'); } };
  assert.equal(await anotarUso(roto, 'real', 'a@x.com', 'licencia', undefined, false, NOW), false);
});

test('resumen: solo recuentos por día y agente, sin huellas; ventana de 14 días; por canal', async () => {
  const K = kv();
  await anotarUso(K, 'real', 'a@x.com', 'instrucciones', 'claire', false, NOW);
  await anotarUso(K, 'real', 'b@x.com', 'licencia', undefined, false, NOW);
  await anotarUso(K, 'real', 'b@x.com', 'instrucciones', 'leo', false, NOW);
  await anotarUso(K, 'real', 'c@x.com', 'licencia', undefined, false, new Date('2026-11-01T10:00:00Z')); // fuera de la ventana
  await anotarUso(K, 'beta', 'd@x.com', 'licencia', undefined, false, NOW); // otro canal
  const r = await resumenUso(K, 'real', 14, NOW);
  assert.match(r, /2 cuenta\(s\) distintas/);
  assert.match(r, /\| 2026-12-18 \| 2 \| 2 \| (claire 1, leo 1|leo 1, claire 1) \|/);
  assert.doesNotMatch(r, /2026-11-01/);
  for (const e of ['a@x.com', 'b@x.com']) assert.ok(!r.includes(await huellaTel(e)));
  assert.match(await resumenUso(kv(), 'beta', 14, NOW), /Sin uso anotado/);
});

test('oposición: con tel:no no anota; el script calcula la misma huella y encuentra sus claves', async () => {
  const K = kv(); const h = await huellaTel('opo@x.com');
  assert.equal(huellaScript(' OPO@x.com '), h);
  await K.put('tel:no:' + h, '1');
  assert.equal(await anotarUso(K, 'real', 'opo@x.com', 'licencia', undefined, false, NOW), false);
  assert.deepEqual(clavesDe([`tel:real:2026-12-18:${h}`, `tel:beta:2026-12-17:${h}`, `tel:real:2026-12-18:otra`, `tel:no:${h}`, `tel:cupo:real:2026-12-18`], h), [`tel:real:2026-12-18:${h}`, `tel:beta:2026-12-17:${h}`]);
});

test('cupo diario por canal: al llegar, deja de anotar (el KV gratis es de todos)', async () => {
  const K = kv(); await K.put('tel:cupo:real:2026-12-18', String(TEL_MAX_DIA));
  assert.equal(await anotarUso(K, 'real', 'nuevo@x.com', 'licencia', undefined, false, NOW), false);
  assert.equal(await anotarUso(K, 'beta', 'nuevo@x.com', 'licencia', undefined, false, NOW), true); // otro canal, su propio cupo
  assert.match(await resumenUso(K, 'real', 1, NOW), /Sin uso anotado|cupo/);
});

