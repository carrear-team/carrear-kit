import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anotarUso, resumenUso, huellaTel, TEL_TTL_S } from '../src/telemetria.ts';

function kv() {
  const m = new Map<string, string>(); const ttl = new Map<string, number | undefined>(); let puts = 0;
  return { m, ttl, get puts() { return puts; },
    async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; },
    async put(k: string, v: string, o?: any) { puts++; m.set(k, v); ttl.set(k, o?.expirationTtl); },
    async list({ prefix }: any) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; } };
}
const NOW = new Date('2026-12-18T10:00:00Z');

test('anota por huella, nunca el correo; caduca a los 365 días; no repite escrituras', async () => {
  const K = kv();
  assert.equal(await anotarUso(K, 'real', 'Ana@X.com', 'licencia', undefined, false, NOW), true);
  assert.equal(await anotarUso(K, 'real', 'ana@x.com', 'licencia', undefined, false, NOW), false); // ya estaba: no escribe
  assert.equal(await anotarUso(K, 'real', 'ana@x.com', 'instrucciones', 'claire', false, NOW), true);
  assert.equal(await anotarUso(K, 'real', 'ana@x.com', 'instrucciones', 'claire', false, NOW), false);
  assert.equal(K.puts, 2);
  const clave = `tel:real:2026-12-18:${await huellaTel('ana@x.com')}`;
  assert.deepEqual(JSON.parse(K.m.get(clave)!), { l: 1, a: ['claire'] });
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
