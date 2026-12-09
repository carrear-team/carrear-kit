import { test } from 'node:test';
import assert from 'node:assert/strict';
import { licVigente } from '../src/web.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]));
  return { m, async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string) { m.set(k, v); }, async delete(k: string) { m.delete(k); } };
}
const hace = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
const ts = (dias: number) => Math.floor(Date.now() / 1000) + dias * 86400;
function stripeDevuelve(sub: any) {
  let llamadas = 0;
  (globalThis as any).fetch = async () => { llamadas++; return new Response(JSON.stringify(sub), { status: 200 }); };
  return () => llamadas;
}
const env = (o: any) => ({ OAUTH_KV: kv(o), STRIPE_SECRET_KEY: 'sk_test_x' } as any);

test('reciente: no llama a Stripe', async () => {
  const n = stripeDevuelve({});
  const l = await licVigente(env({ 'lic:a@x.com': { estado: 'activa', addons: [], hasta: '2999-01-01', subId: 'sub_1', updatedAt: hace(1) } }), 'a@x.com');
  assert.equal(l?.estado, 'activa'); assert.equal(n(), 0);
});

test('aviso perdido: vieja y vencida, Stripe sigue activa → activa con fecha nueva', async () => {
  const n = stripeDevuelve({ id: 'sub_1', status: 'active', customer: 'cus_1', current_period_end: ts(30), metadata: { email: 'a@x.com', addons: 'nina' } });
  const l = await licVigente(env({ 'lic:a@x.com': { estado: 'activa', addons: [], hasta: '2020-01-01', subId: 'sub_1', updatedAt: hace(48) } }), 'a@x.com');
  assert.equal(n(), 1); assert.equal(l?.estado, 'activa'); assert.ok(l!.hasta > new Date().toISOString().slice(0, 10)); assert.deepEqual(l?.addons, ['nina']);
});

test('cancelada en Stripe → inactiva', async () => {
  stripeDevuelve({ id: 'sub_1', status: 'canceled', customer: 'cus_1', current_period_end: ts(-1), metadata: { email: 'a@x.com' } });
  const l = await licVigente(env({ 'lic:a@x.com': { estado: 'activa', addons: [], hasta: '2999-01-01', subId: 'sub_1', updatedAt: hace(10) } }), 'a@x.com');
  assert.equal(l?.estado, 'inactiva');
});

test('Stripe falla → se queda lo guardado', async () => {
  (globalThis as any).fetch = async () => { throw new Error('red'); };
  const l = await licVigente(env({ 'lic:a@x.com': { estado: 'activa', addons: [], hasta: '2999-01-01', subId: 'sub_1', updatedAt: hace(10) } }), 'a@x.com');
  assert.equal(l?.estado, 'activa');
});

test('sin licencia o sin suscripción: no llama a Stripe', async () => {
  const n = stripeDevuelve({});
  assert.equal(await licVigente(env({}), 'b@x.com'), null);
  const l = await licVigente(env({ 'lic:c@x.com': { estado: 'activa', addons: [], hasta: '', updatedAt: hace(99) } }), 'c@x.com');
  assert.equal(l?.estado, 'activa'); assert.equal(n(), 0);
});

test('la suscripción es de otro correo → no se toca', async () => {
  stripeDevuelve({ id: 'sub_1', status: 'canceled', customer: 'cus_1', current_period_end: ts(-1), metadata: { email: 'otro@x.com' } });
  const l = await licVigente(env({ 'lic:a@x.com': { estado: 'activa', addons: [], hasta: '2999-01-01', subId: 'sub_1', updatedAt: hace(10) } }), 'a@x.com');
  assert.equal(l?.estado, 'activa');
});

test('licencia regalo: sin Stripe, activa hasta su fecha y nunca llama a Stripe', async () => {
  const n = stripeDevuelve({});
  const l = await licVigente(env({ 'lic:r@x.com': { estado: 'activa', addons: ['pro', 'nina', 'marco'], hasta: '2999-01-15', origen: 'regalo', updatedAt: hace(500) } }), 'r@x.com');
  assert.equal(l?.estado, 'activa'); assert.equal(l?.origen, 'regalo'); assert.equal(n(), 0);
});

test('regalo y luego se suscribe: Stripe sustituye el regalo (origen «suscripcion»)', async () => {
  const n = stripeDevuelve({ id: 'sub_9', status: 'trialing', customer: 'cus_9', trial_end: ts(30), metadata: { email: 'r@x.com', addons: 'nina' } });
  const l = await licVigente(env({ 'lic:r@x.com': { estado: 'activa', addons: ['pro', 'nina', 'marco'], hasta: '2020-01-01', origen: 'regalo', subId: 'sub_9', updatedAt: hace(48) } }), 'r@x.com');
  assert.equal(n(), 1); assert.equal(l?.origen, 'suscripcion'); assert.deepEqual(l?.addons, ['nina']); assert.equal(l?.customerId, 'cus_9');
});
