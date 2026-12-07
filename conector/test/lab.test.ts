import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metodoLab } from '../src/lab.ts';

function kv() { const m = new Map<string, string>(); return { m, async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string) { m.set(k, v); } }; }
const TXT = '# Método\n' + 'x'.repeat(600);

test('lee de GitHub con token, alias marco y guarda copia', async () => {
  const K = kv(); let pedida = ''; let auth = '';
  const f: any = async (u: string, o: any) => { pedida = u; auth = o.headers.Authorization; return new Response(TXT, { status: 200 }); };
  const r = await metodoLab({ OAUTH_KV: K, GITHUB_TOKEN: 't' }, 'marco', f);
  assert.equal(r.texto, TXT); assert.equal(r.origen, 'github');
  assert.match(pedida, /carrear-team\/carrear-fuente\/contents\/salida\/lab\/marco-team\.md\?ref=main$/);
  assert.equal(auth, 'Bearer t');
  assert.ok(K.m.get('lab:ultimo:marco-team'));
});

test('GitHub caído: sirve la última copia y lo dice', async () => {
  const K = kv(); await K.put('lab:ultimo:leo', JSON.stringify({ at: '2026-12-04T14:00:00Z', texto: TXT }));
  const r = await metodoLab({ OAUTH_KV: K, GITHUB_TOKEN: 't' }, 'leo', (async () => new Response('no', { status: 502 })) as any);
  assert.equal(r.texto, TXT); assert.match(r.origen!, /copia del 2026-12-04 14:00/);
});

test('sin token ni copia: error claro', async () => {
  const r = await metodoLab({ OAUTH_KV: kv() }, 'leo', (async () => { throw new Error('no debe llamar'); }) as any);
  assert.match(r.error!, /Falta el token/);
});

test('respuesta corta (no es un método) no se acepta', async () => {
  const r = await metodoLab({ OAUTH_KV: kv(), GITHUB_TOKEN: 't' }, 'nina', (async () => new Response('Not Found', { status: 200 })) as any);
  assert.match(r.error!, /No pude leer/);
});

import { metodoEmpresa } from '../src/lab.ts';

test('empresa: lee empresa/carrear-<x>/SKILL.md de main y acepta el prefijo carrear-', async () => {
  const K = kv(); let pedida = '';
  const f: any = async (u: string) => { pedida = u; return new Response(TXT, { status: 200 }); };
  const r = await metodoEmpresa({ OAUTH_KV: K, GITHUB_TOKEN: 't' }, 'carrear-CTO', f);
  assert.equal(r.texto, TXT);
  assert.match(pedida, /contents\/empresa\/carrear-cto\/SKILL\.md\?ref=main$/);
  assert.ok(K.m.get('lab:ultimo:empresa-cto'));
});

test('empresa: agente desconocido no llama a GitHub', async () => {
  const r = await metodoEmpresa({ OAUTH_KV: kv(), GITHUB_TOKEN: 't' }, 'leo', (async () => { throw new Error('no debe llamar'); }) as any);
  assert.match(r.error!, /desconocido/);
});
