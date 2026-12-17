// Botón «Entrar» (17-dic): la página guarda su enlace por canal y correo; la web lo lee.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardarMiPagina, leerMiPagina, clavePag } from '../src/mipagina.ts';
function kv(){ const m = new Map<string, string>(); return { m, async get(k: string, t?: any){ const v = m.get(k); if(v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string){ m.set(k, v); } }; }
const A = 'https://claude.ai/artifact/At6nQ11SM9DEcwAcmRT7FB', W = 'https://claude.ai/artifact/5hnbYZNfg5XrnCdFFaczr';

test('guarda solo enlaces de claude.ai, por canal y correo, sin pisar el otro producto', async () => {
  const k = kv();
  assert.deepEqual(await guardarMiPagina(k, 'lab', 'Eric@Gmail.com', { url: A }), { ok: true });
  assert.deepEqual(await guardarMiPagina(k, 'lab', 'eric@gmail.com', { url: W, producto: 'works' }), { ok: true });
  assert.deepEqual(await guardarMiPagina(k, 'lab', 'eric@gmail.com', { url: A }), { ok: true, sinCambios: true });
  assert.ok((await guardarMiPagina(k, 'lab', 'eric@gmail.com', { url: 'https://evil.example/artifact/x' })).error);
  assert.ok((await guardarMiPagina(k, 'lab', 'eric@gmail.com', { url: 'javascript:alert(1)' })).error);
  assert.deepEqual(await leerMiPagina(k, 'lab', 'ERIC@gmail.com'), { mycarrear: A, works: W });
  assert.equal(await leerMiPagina(k, 'beta', 'eric@gmail.com'), null);
  assert.equal(clavePag('beta', ' X@Y.com '), 'pag:beta:x@y.com');
});
