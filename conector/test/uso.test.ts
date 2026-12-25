import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registrarUso, revisarSinUso, suscripcionActiva, claveUso, USO_TTL_S } from '../src/uso.ts';
import { huellaTel } from '../src/telemetria.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const ttl = new Map<string, number | undefined>(); let puts = 0; let borrados = 0;
  return { m, ttl, get puts() { return puts; }, get borrados() { return borrados; },
    async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; },
    async put(k: string, v: string, o?: any) { puts++; m.set(k, v); ttl.set(k, o?.expirationTtl); },
    async delete(k: string) { borrados++; m.delete(k); },
    async list({ prefix }: any) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; } };
}
const NOW = new Date('2026-12-24T03:00:00Z');

test('registrarUso: por huella, nunca el correo; TTL deslizante; 1 escritura al mes como mucho', async () => {
  const K = kv();
  assert.equal(await registrarUso(K, 'real', 'Ana@X.com', false, NOW), true);
  assert.equal(await registrarUso(K, 'real', 'ana@x.com', false, new Date('2027-01-10T00:00:00Z')), false); // < 30 días
  assert.equal(await registrarUso(K, 'real', 'ana@x.com', false, new Date('2027-01-25T00:00:00Z')), true);  // ≥ 30 días
  assert.equal(K.puts, 2);
  const c = claveUso('real', await huellaTel('ana@x.com'));
  assert.equal(K.m.get(c), '2027-01-25'); assert.equal(K.ttl.get(c), USO_TTL_S);
  assert.ok(![...K.m.keys(), ...K.m.values()].some((x) => /ana|x\.com/i.test(x)));
});

test('registrarUso: no anota lab ni equipo; un KV roto no rompe', async () => {
  const K = kv();
  assert.equal(await registrarUso(K, 'lab', 'a@x.com', false, NOW), false);
  assert.equal(await registrarUso(K, 'beta', 'a@x.com', true, NOW), false);
  assert.equal(K.m.size, 0);
  const roto: any = { async get() { throw new Error('kv'); }, async put() { throw new Error('kv'); } };
  assert.equal(await registrarUso(roto, 'real', 'a@x.com', false, NOW), false);
});

test('suscripcionActiva: de pago en vigor sí; regalo nunca', () => {
  assert.equal(suscripcionActiva({ origen: 'suscripcion', estado: 'activa', hasta: '2027-01-01' }, '2026-12-24'), true);
  assert.equal(suscripcionActiva({ origen: 'suscripcion', stripeStatus: 'active', hasta: '2020-01-01' }, '2026-12-24'), true);
  assert.equal(suscripcionActiva({ origen: 'suscripcion', estado: 'inactiva', hasta: '2025-01-01' }, '2026-12-24'), false);
  assert.equal(suscripcionActiva({ origen: 'regalo', estado: 'activa', hasta: '2027-01-01' }, '2026-12-24'), false);
});

test('revisarSinUso: EN SECO, solo cuenta; no borra ni escribe; fuera equipo, suscripción activa y otros canales', async () => {
  const hViejo = await huellaTel('vieja@x.test'), hReciente = await huellaTel('usa@x.test');
  const K = kv({
    'lic:vieja@x.test': { estado: 'inactiva', origen: 'regalo', hasta: '2025-06-01', updatedAt: '2025-06-01T00:00:00Z' },           // candidata (regalo)
    'lic:usa@x.test': { estado: 'inactiva', origen: 'regalo', hasta: '2025-06-01', updatedAt: '2025-06-01T00:00:00Z' },             // usó hace poco
    'lic:pago@x.test': { estado: 'activa', origen: 'suscripcion', hasta: '2027-02-01', updatedAt: '2025-01-01T00:00:00Z' },          // suscripción activa
    'lic:baja@x.test': { estado: 'inactiva', origen: 'suscripcion', hasta: '2025-03-01', updatedAt: '2025-03-02T00:00:00Z' },        // candidata (otra)
    'lic:nueva@x.test': { estado: 'inactiva', origen: 'regalo', hasta: '2026-03-01', updatedAt: '2026-03-01T00:00:00Z' },           // < 12 meses
    'lic:eric@equipo.test': { estado: 'inactiva', origen: 'regalo', hasta: '2024-01-01' },                                         // equipo
    'lic:beta:otra@x.test': { estado: 'inactiva', origen: 'regalo', hasta: '2024-01-01' },                                         // otro canal
    [claveUso('real', hReciente)]: '2026-11-30',
    [claveUso('real', hViejo)]: '2025-05-01',
  });
  const antes = K.puts;
  const r = await revisarSinUso(K, 'real', ['Eric@Equipo.test'], NOW);
  assert.deepEqual(r, { canal: 'real', seco: true, revisadas: 6, equipo: 1, conSuscripcion: 1, candidatas: 2, regalo: 1, otras: 1 });
  assert.equal(K.puts, antes); assert.equal(K.borrados, 0);
  assert.ok(!/@|x\.test|[0-9a-f]{24}/.test(JSON.stringify(r)), 'el recuento no lleva correos ni huellas');
});

test('revisarSinUso: lab no revisa; Beta solo sus licencias', async () => {
  const K = kv({ 'lic:lab:a@x.test': { hasta: '2020-01-01' }, 'lic:beta:b@x.test': { hasta: '2020-01-01' }, 'lic:c@x.test': { hasta: '2020-01-01' } });
  assert.equal((await revisarSinUso(K, 'lab', [], NOW)).revisadas, 0);
  const b = await revisarSinUso(K, 'beta', [], NOW);
  assert.equal(b.revisadas, 1); assert.equal(b.candidatas, 1);
});
