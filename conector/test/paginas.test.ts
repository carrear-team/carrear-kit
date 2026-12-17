// Dos páginas (m-20261216-arquitectura-dos-paginas-my-carrear-y-wo): pruebas de comportamiento del producto en la licencia y en «pagina».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { servirPagina, productoDe, agentePermitido } from '../src/paginas.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const leidas: string[] = [];
  return { m, leidas, async get(k: string, t?: any) { leidas.push(k); const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; } };
}
const MC = { 'pagina:lab': { version: '2.0.16', partes: 2, sha: 'a' }, 'pagina:2.0.16:0': 'mc0', 'pagina:2.0.16:1': 'mc1', 'pagina:actual': { version: '2.0.7', partes: 1 }, 'pagina:2.0.7:0': 'viejo' };
const WK = { 'works:lab': { version: '0.1.0', partes: 1, sha: 'w', producto: 'works' }, 'works:0.1.0:0': 'wk0' };
const LIC_W = { producto: 'works' }, LIC_MC = {};

test('productoDe: sin campo o desconocido = mycarrear; solo «works» es works', () => {
  assert.equal(productoDe(null), 'mycarrear'); assert.equal(productoDe({}), 'mycarrear');
  assert.equal(productoDe({ producto: 'otro' }), 'mycarrear'); assert.equal(productoDe({ producto: 'works' }), 'works');
});

test('sin producto: My CarrEar idéntica a antes (canal, respaldo pagina:actual, sin campo producto)', async () => {
  assert.deepEqual(await servirPagina(kv(MC), 'lab', LIC_W, {}), { version: '2.0.16', partes: 2, sha: 'a' });
  assert.deepEqual(await servirPagina(kv(MC), 'lab', LIC_MC, { parte: 1 }), { version: '2.0.16', partes: 2, parte: 1, texto: 'mc1' });
  assert.deepEqual(await servirPagina(kv(MC), 'real', LIC_MC, { parte: 0 }), { version: '2.0.7', partes: 1, parte: 0, texto: 'viejo' });
  assert.deepEqual(await servirPagina(kv(MC), 'lab', LIC_MC, { producto: 'mycarrear' }), { version: '2.0.16', partes: 2, sha: 'a' });
});

test('Works con licencia works en Lab: works:lab y sus partes', async () => {
  assert.deepEqual(await servirPagina(kv({ ...MC, ...WK }), 'lab', LIC_W, { producto: 'works' }), { version: '0.1.0', partes: 1, sha: 'w', producto: 'works' });
  assert.deepEqual(await servirPagina(kv({ ...MC, ...WK }), 'lab', LIC_W, { producto: 'works', parte: 0 }), { version: '0.1.0', partes: 1, parte: 0, texto: 'wk0', producto: 'works' });
});

test('Works sin licencia works, o fuera de Lab: no disponible y no lee el KV', async () => {
  for (const [canal, lic] of [['lab', LIC_MC], ['beta', LIC_W], ['real', LIC_W]] as const) {
    const K = kv({ ...MC, ...WK, 'works:beta': WK['works:lab'], 'works:real': WK['works:lab'] });
    const r: any = await servirPagina(K, canal, lic, { producto: 'works' });
    assert.match(r.error, /no está disponible/); assert.equal(K.leidas.length, 0);
  }
});

test('Works nunca cae a pagina:<canal> ni a pagina:actual', async () => {
  const K = kv(MC);
  const r: any = await servirPagina(K, 'lab', LIC_W, { producto: 'works' });
  assert.match(r.error, /no está disponible/); assert.deepEqual(K.leidas, ['works:lab']);
});

test('Works no sirve un manifiesto sin producto works', async () => {
  const r: any = await servirPagina(kv({ 'works:lab': { version: '2.0.16', partes: 1 } }), 'lab', LIC_W, { producto: 'works' });
  assert.match(r.error, /no está disponible/);
});

test('producto desconocido: error claro', async () => {
  const r: any = await servirPagina(kv(MC), 'lab', LIC_W, { producto: 'b2b' });
  assert.match(r.error, /Producto desconocido/);
});

test('agentes B2B: solo licencia works en Lab; los demás, siempre', () => {
  assert.equal(agentePermitido('nina-business', 'lab', 'works'), true);
  assert.equal(agentePermitido('marco-works', 'lab', 'mycarrear'), false);
  assert.equal(agentePermitido('nina-business', 'beta', 'works'), false);
  assert.equal(agentePermitido('marco-works', 'real', 'works'), false);
  assert.equal(agentePermitido('nina', 'real', 'mycarrear'), true);
  assert.equal(agentePermitido('claire', 'beta', 'works'), true);
});

test('carga por partes: el manifiesto con grupos los anuncia y sirve sus partes; sin grupos, igual que antes', async () => {
  const G = { 'pagina:lab': { version: '2.0.20', partes: 2, sha: 'a', grupos: { nucleo: [2, 1, 'n'], i18n: [3, 1, 'i'], resto: [4, 1, 'r'] }, total: 5 },
    'pagina:2.0.20:0': 'p0', 'pagina:2.0.20:1': 'p1', 'pagina:2.0.20:2': 'nu', 'pagina:2.0.20:3': 'di', 'pagina:2.0.20:4': 're' };
  assert.deepEqual(await servirPagina(kv(G), 'lab', LIC_MC, {}), { version: '2.0.20', partes: 2, sha: 'a', grupos: G['pagina:lab'].grupos, total: 5 });
  assert.deepEqual(await servirPagina(kv(G), 'lab', LIC_MC, { parte: 4 }), { version: '2.0.20', partes: 2, parte: 4, texto: 're', grupos: G['pagina:lab'].grupos, total: 5 });
  assert.deepEqual(await servirPagina(kv(G), 'lab', LIC_MC, { parte: 5 }), { error: 'Parte fuera de rango: 5' });
  assert.deepEqual(await servirPagina(kv(MC), 'lab', LIC_MC, { parte: 2 }), { error: 'Parte fuera de rango: 2' });
});
