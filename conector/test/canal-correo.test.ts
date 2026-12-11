import { test } from 'node:test';
import assert from 'node:assert/strict';
import { licVigente, leerLic, claveLic } from '../src/web.ts';
import { armarCorreo, correosDelDia, correoUnaVez } from '../src/correo.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { m, async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; },
    async put(k: string, v: string) { m.set(k, v); }, async delete(k: string) { m.delete(k); },
    async list({ prefix }: any) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; } };
}
const hoy = new Date().toISOString().slice(0, 10);
const en = (n: number) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10);
const ahora = new Date().toISOString();

test('claves por canal: real sin prefijo, beta y lab con el suyo', () => {
  assert.equal(claveLic({}, 'A@x.com'), 'lic:a@x.com');
  assert.equal(claveLic({ CANAL: 'beta' }, 'a@x.com'), 'lic:beta:a@x.com');
  assert.equal(claveLic({ CANAL: 'lab' }, 'a@x.com'), 'lic:lab:a@x.com');
});

test('una compra de Beta no vale en Real', async () => {
  const k = kv({ 'lic:beta:a@x.com': { estado: 'activa', addons: [], hasta: en(30), subId: 'sub_b', updatedAt: ahora } });
  assert.equal(await leerLic({ OAUTH_KV: k } as any, 'a@x.com'), null);
  assert.equal((await leerLic({ OAUTH_KV: k, CANAL: 'beta' } as any, 'a@x.com'))?.subId, 'sub_b');
});

test('Beta lee el regalo de Real (solo lectura) y no lo revalida', async () => {
  let n = 0; (globalThis as any).fetch = async () => { n++; return new Response('{}'); };
  const k = kv({ 'lic:a@x.com': { estado: 'activa', addons: ['pro'], hasta: en(10), origen: 'regalo', updatedAt: ahora } });
  const l = await licVigente({ OAUTH_KV: k, CANAL: 'beta', STRIPE_SECRET_KEY: 'sk_test_x' } as any, 'a@x.com');
  assert.equal(l?.origen, 'regalo'); assert.equal(l?.canal, 'real'); assert.equal(n, 0);
  assert.equal(k.m.has('lic:beta:a@x.com'), false);
});

test('correo de bienvenida: enlace a la bienvenida, pasos y plugin del canal', () => {
  const l: any = { estado: 'activa', addons: [], hasta: '2027-01-20', origen: 'regalo', updatedAt: ahora };
  const r = armarCorreo('bienvenida', l, 'https://mycarrear.com');
  assert.match(r.html, /https:\/\/mycarrear\.com\/#gracias&lang=es/); assert.match(r.html, /Instala CarrEar/); assert.match(r.html, /«carrear»/); assert.match(r.html, /20 de enero de 2027/);
  assert.match(armarCorreo('bienvenida', l, 'https://beta.mycarrear.com').html, /«carrear-beta»/);
  assert.match(armarCorreo('bienvenida', { ...l, lang: 'fr' }, 'https://mycarrear.com').asunto, /Bienvenue/);
});

test('cron: bienvenida a regalos, aviso a 7 días, fin el día; una sola vez; ignora otros canales', async () => {
  const enviados: any[] = [];
  (globalThis as any).fetch = async (_u: string, o: any) => { enviados.push(JSON.parse(o.body)); return new Response('{}', { status: 202 }); };
  const k = kv({
    'lic:r1@x.com': { estado: 'activa', addons: [], hasta: en(7), origen: 'regalo', updatedAt: ahora },
    'lic:r2@x.com': { estado: 'activa', addons: [], hasta: hoy, origen: 'regalo', updatedAt: ahora },
    'lic:p@x.com': { estado: 'activa', addons: [], hasta: en(40), origen: 'suscripcion', stripeStatus: 'active', updatedAt: ahora },
    'lic:beta:b@x.com': { estado: 'activa', addons: [], hasta: en(7), origen: 'regalo', updatedAt: ahora },
  });
  const env: any = { OAUTH_KV: k, BIRD_API_KEY: 'bk_eu1_x' };
  const r = await correosDelDia(env, 'https://mycarrear.com', hoy);
  const para = enviados.map((e) => e.to[0] + ':' + e.subject).sort();
  assert.equal(r.enviados, 4, para.join(' | ')); // r1 bienvenida + aviso7, r2 bienvenida + fin
  assert.ok(enviados.every((e) => e.from.includes('hello@carrearworks.com') && e.category === 'transactional'));
  assert.ok(!para.some((x) => x.startsWith('b@x.com') || x.startsWith('p@x.com')));
  const r2 = await correosDelDia(env, 'https://mycarrear.com', hoy);
  assert.equal(r2.enviados, 0);
});

test('sin BIRD_API_KEY no se manda nada', async () => {
  const r = await correoUnaVez({ OAUTH_KV: kv() } as any, 'bienvenida', 'a@x.com', { estado: 'activa', addons: [], hasta: en(5), updatedAt: ahora } as any, 'https://mycarrear.com');
  assert.equal(r.ok, false);
});

test('suscripción de prueba (4242) en periodo gratis: sin aviso de «primer cobro»; con modo real, sí', async () => {
  const enviados: any[] = [];
  (globalThis as any).fetch = async (_u: string, o: any) => { enviados.push(JSON.parse(o.body)); return new Response('{}', { status: 202 }); };
  const k = kv({
    'lic:t@x.com': { estado: 'activa', addons: [], hasta: en(7), origen: 'suscripcion', stripeStatus: 'trialing', updatedAt: ahora },
    'lic:v@x.com': { estado: 'activa', addons: [], hasta: en(7), origen: 'suscripcion', stripeStatus: 'trialing', modo: 'real', updatedAt: ahora },
  });
  await correosDelDia({ OAUTH_KV: k, BIRD_API_KEY: 'bk_eu1_x' } as any, 'https://mycarrear.com', hoy);
  assert.deepEqual(enviados.map((e) => e.to[0]), ['v@x.com']);
  assert.ok(![...k.m.keys()].some((x) => x.includes('@')&&x.startsWith('mail:')), 'la marca no guarda el correo en claro');
});

test('idioma: es|fr|en de la licencia; si no, Accept-Language; si no, es', async () => {
  const { idioma } = await import('../src/correo.ts');
  assert.equal(idioma('fr'), 'fr'); assert.equal(idioma('EN-gb'), 'en'); assert.equal(idioma('de'), 'es');
  assert.equal(idioma('', 'de-DE,fr;q=0.8,en;q=0.5'), 'fr'); assert.equal(idioma(undefined, null), 'es'); assert.equal(idioma('xx', 'en-US'), 'en');
});

test('bienvenida del piloto (regalo): requisitos, 90 min, misión, ayuda y sin precio en cifra; la general sin «10 minutos»', () => {
  const r: any = { estado: 'activa', addons: [], hasta: '2027-01-20', origen: 'regalo', updatedAt: ahora };
  for (const [lang, asunto, pro] of [['es', /prueba/, /Claude Pro/], ['fr', /essai/, /Claude Pro/], ['en', /trial/, /Claude Pro/]] as const) {
    const m = armarCorreo('bienvenida', { ...r, lang }, 'https://mycarrear.com');
    assert.match(m.asunto, asunto); assert.match(m.html, pro); assert.match(m.html, /90/); assert.match(m.html, /hello@|Instala CarrEar/);
    assert.doesNotMatch(m.html, /2[,.]90/); assert.match(m.html, new RegExp(`#gracias&lang=${lang}`));
  }
  const s: any = { estado: 'activa', addons: [], hasta: '2027-01-20', origen: 'suscripcion', modo: 'real', updatedAt: ahora };
  const g = armarCorreo('bienvenida', s, 'https://mycarrear.com');
  assert.match(g.asunto, /Bienvenido a My CarrEar/); assert.doesNotMatch(g.html, /10 minutos/); assert.match(g.html, /Claude Pro/);
  for (const tipo of ['aviso7', 'fin'] as const) {
    const a = armarCorreo(tipo, r, 'https://mycarrear.com');
    assert.doesNotMatch(a.html, /2[,.]90/); assert.match(a.html, /precio de fundador/); assert.match(a.html, /Qué te haría seguir/);
  }
});
