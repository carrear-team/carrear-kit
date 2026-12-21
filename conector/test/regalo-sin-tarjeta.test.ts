// Licencia regalo en Real: al entrar con Google desde la web va directo a «#gracias», sin Stripe ni tarjeta
// (m-20261221-web-de-real-antes-del-8-ene-el-alta-de-e, sesión EXATEC del 8-ene-2027). Solo KV simulado: nunca el KV real ni Stripe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webRoute } from '../src/web.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { m, async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string) { m.set(k, v); }, async delete(k: string) { m.delete(k); } };
}
const BASE = 'https://mycarrear.com';
const manana = new Date(Date.now() + 86400e3).toISOString().slice(0, 10);
const ayer = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);

// Google simulado: devuelve el correo dado. Cualquier llamada a Stripe se apunta (no debe haber ninguna con regalo vigente).
function red(email: string) {
  const stripe: string[] = [];
  (globalThis as any).fetch = async (u: any) => {
    const url = String(u);
    if (url.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ access_token: 'at' });
    if (url.startsWith('https://openidconnect.googleapis.com/')) return Response.json({ email, email_verified: true });
    if (url.startsWith('https://api.stripe.com/')) { stripe.push(url); return Response.json({ id: 'cs_test', url: 'https://checkout.stripe.com/x' }); }
    throw new Error('red no esperada: ' + url);
  };
  return stripe;
}
async function vuelta(env: any) {
  await env.OAUTH_KV.put('webst:web.s1', JSON.stringify({ verifier: 'v', para: 'pagar', extras: '', lang: 'es' }));
  const u = new URL(BASE + '/callback?state=web.s1&code=c');
  return webRoute(new Request(u), env, u);
}
const env = (o: any) => ({ OAUTH_KV: kv(o), GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 's', STRIPE_SECRET_KEY: 'sk_test_x', PUBLIC_URL: BASE } as any);

test('Real, regalo vigente: entra con Google y va a la bienvenida sin Stripe', async () => {
  const stripe = red('egresado@gmail.com');
  const e = env({ 'lic:egresado@gmail.com': { estado: 'activa', addons: ['pro', 'nina', 'marco'], hasta: manana, origen: 'regalo', lang: 'es', updatedAt: 'x' } });
  const r = await vuelta(e);
  assert.equal(r!.status, 302);
  const g = new URL(r!.headers.get('Location')!);
  assert.equal(g.pathname, '/gracias'); assert.ok(g.searchParams.get('g'));
  assert.equal(stripe.length, 0);
  const r2 = await webRoute(new Request(g), e, g);
  assert.match(r2!.headers.get('Location')!, /^https:\/\/mycarrear\.com\/#gracias&email=e%E2%80%A6%40gmail\.com/);
  assert.equal(stripe.length, 0);
});

test('Real, regalo vencido: sí pasa a Stripe (para suscribirse con su tarjeta y su sí)', async () => {
  const stripe = red('egresado@gmail.com');
  const e = env({ 'lic:egresado@gmail.com': { estado: 'activa', addons: [], hasta: ayer, origen: 'regalo', lang: 'es', updatedAt: 'x' } });
  const r = await vuelta(e);
  assert.equal(r!.status, 303); assert.equal(stripe.length, 1);
});
