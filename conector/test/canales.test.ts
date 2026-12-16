// Beta y Real separados (16-dic-2026): lo que se sube para Beta no llega a Real, y Real sigue leyendo lo de siempre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoVersion, versionParaServir, fijarVersion, cambiosDe, claveAgente, claveCanal, leerDeCanal } from '../src/versiones.ts';
import { metodoLab, ramaDe } from '../src/lab.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const leidas: string[] = [], escritas: string[] = [];
  return { m, leidas, escritas, async get(k: string, t?: any) { leidas.push(k); const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string) { escritas.push(k); m.set(k, v); } };
}
const PUB = { version: '1.1', novedades: 'n', plazoDias: 30, para: 'todos', porDefecto: '1.1' };
const metodo = (k: any, canal: string, v: string) => leerDeCanal(k, canal, claveAgente('claire', v));
// Como está el KV hoy: métodos y cambios sin canal.
const HOY = () => kv({ 'version:real': PUB, 'version:beta': PUB, 'metodo:1.1:claire': 'publicado', 'cambios:1.1': { novedades: 'publicado' } });

test('recién desplegado, sin migrar nada: los dos canales sirven lo mismo que antes', async () => {
  const k = HOY();
  assert.equal(await metodo(k, 'real', '1.1'), 'publicado');
  assert.equal(await metodo(k, 'beta', '1.1'), 'publicado');
  assert.equal((await cambiosDe(k, 'beta', 'a@x.com', { version: '1.1', parte: 'novedades' }) as any).texto, 'publicado');
});

test('un parche de la misma versión en Beta no se ve en Real; al borrarlo, Beta vuelve a lo publicado', async () => {
  const k = HOY();
  await k.put('metodo:beta:1.1:claire', 'parche');
  await k.put('cambios:beta:1.1', JSON.stringify({ novedades: 'parche' }));
  assert.equal(await metodo(k, 'beta', '1.1'), 'parche');
  assert.equal(await metodo(k, 'real', '1.1'), 'publicado');
  assert.equal((await cambiosDe(k, 'beta', 'a@x.com', { version: '1.1', parte: 'novedades' }) as any).texto, 'parche');
  assert.equal((await cambiosDe(k, 'real', 'a@x.com', { version: '1.1', parte: 'novedades' }) as any).texto, 'publicado');
  k.m.delete('metodo:beta:1.1:claire');
  assert.equal(await metodo(k, 'beta', '1.1'), 'publicado');
});

test('Real nunca lee ni escribe una clave de Beta, aunque le falte la suya', async () => {
  const k = kv({ 'version:real': { ...PUB, version: '1.3' }, 'metodo:beta:1.3:claire': 'candidata', 'cambios:beta:1.3': { novedades: 'candidata' }, 'ver:beta:a@x.com': { instalada: '1.3' } });
  assert.equal(await metodo(k, 'real', '1.3'), null);
  assert.ok((await cambiosDe(k, 'real', 'a@x.com', { version: '1.3' }) as any).error);
  await fijarVersion(k, 'real', 'a@x.com', { version: '1.3', confirmado: true });
  assert.deepEqual([...k.leidas, ...k.escritas].filter((x) => /:beta:/.test(x)), []);
  assert.ok(k.m.has('ver:a@x.com'));
});

test('la misma cuenta en los dos canales: instalar una versión en Beta no cambia la que recibe en Real', async () => {
  const k = kv({ 'version:real': PUB, 'version:beta': { ...PUB, version: '1.3' }, 'ver:a@x.com': { instalada: '1.1', anterior: null, vistaEn: {} } });
  assert.equal((await estadoVersion(k, 'beta', 'a@x.com')).disponible, '1.3');
  assert.equal((await fijarVersion(k, 'beta', 'a@x.com', { version: '1.3', confirmado: true }) as any).ok, true);
  assert.deepEqual(await versionParaServir(k, 'beta', 'a@x.com'), { version: '1.3' });
  assert.deepEqual(await versionParaServir(k, 'real', 'a@x.com'), { version: '1.1' });
  assert.equal(JSON.parse(k.m.get('ver:a@x.com')!).instalada, '1.1');
});

test('claves por canal', () => {
  assert.equal(claveCanal('real', 'metodo:1.1:leo'), 'metodo:1.1:leo');
  assert.equal(claveCanal('beta', 'metodo:1.1:leo'), 'metodo:beta:1.1:leo');
  assert.equal(claveCanal('beta', 'ver:a@x.com'), 'ver:beta:a@x.com');
});

test('lab: solo la cuenta de la lista lee la rama de prueba, con su propia copia de seguridad', async () => {
  const env = { FUENTE_RAMAS: 'Prueba@x.com=edmond/candidata; otra@x.com=x' };
  assert.equal(ramaDe(env, 'prueba@x.com'), 'edmond/candidata');
  assert.equal(ramaDe(env, 'eric@x.com'), undefined);
  assert.equal(ramaDe({}, 'prueba@x.com'), undefined);
  const k = kv(); let url = ''; const largo = 'x'.repeat(600);
  const ok: any = async (u: string) => { url = u; return new Response(largo); };
  await metodoLab({ OAUTH_KV: k, GITHUB_TOKEN: 't', FUENTE_RAMA: 'edmond/candidata' }, 'leo', ok);
  assert.match(url, /ref=edmond%2Fcandidata$/);
  assert.deepEqual(k.escritas, ['lab:ultimo:leo@edmond/candidata']);
  const caido: any = async () => new Response('', { status: 502 });
  assert.ok((await metodoLab({ OAUTH_KV: k, GITHUB_TOKEN: 't' }, 'leo', caido)).error); // main no hereda la copia de la rama
});
