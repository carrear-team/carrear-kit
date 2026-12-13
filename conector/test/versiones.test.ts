import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoVersion, versionParaServir, fijarVersion, cambiosDe, claveAgente, cmpVersion, avisoVersion } from '../src/versiones.ts';

function kv(init: Record<string, any> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { m, async get(k: string, t?: any) { const v = m.get(k); if (v === undefined) return null; return t === 'json' ? JSON.parse(v) : v; }, async put(k: string, v: string) { m.set(k, v); } };
}
const PUB = { version: '1.0', novedades: 'n', plazoDias: 30, para: 'todos', porDefecto: '0.2' };
const D = (s: string) => new Date(s + 'T10:00:00Z');

test('alias marco y legado', () => {
  assert.equal(claveAgente('marco', '1.0'), 'metodo:1.0:marco-team');
  assert.equal(claveAgente('marco', '0.2'), 'metodo:marco');
  assert.equal(claveAgente('leo', '1.0'), 'metodo:1.0:leo');
  assert.equal(cmpVersion('1.0', '0.2'), 1); assert.equal(cmpVersion('1.10', '1.9'), 1); assert.equal(cmpVersion('1.0', '1.0'), 0);
});

test('sin publicación: instalada 0.2, nada disponible', async () => {
  const e = await estadoVersion(kv(), 'real', 'a@x.com');
  assert.equal(e.instalada, '0.2'); assert.equal(e.disponible, undefined);
});

test('disponible con plazo de 30 días desde que se vio, y no se mueve', async () => {
  const k = kv({ 'version:real': PUB });
  const e1 = await estadoVersion(k, 'real', 'a@x.com', D('2026-12-08'));
  assert.equal(e1.disponible, '1.0'); assert.equal(e1.fechaLimite, '2027-01-07'); assert.equal(e1.vencida, false);
  const e2 = await estadoVersion(k, 'real', 'a@x.com', D('2026-12-20'));
  assert.equal(e2.fechaLimite, '2027-01-07');
  const e3 = await estadoVersion(k, 'real', 'a@x.com', D('2027-01-08'));
  assert.equal(e3.vencida, true);
});

test('publicación por grupos: solo los de la lista', async () => {
  const k = kv({ 'version:real': { ...PUB, para: ['Piloto@x.com'] } });
  assert.equal((await estadoVersion(k, 'real', 'piloto@x.com')).disponible, '1.0');
  assert.equal((await estadoVersion(k, 'real', 'otro@x.com')).disponible, undefined);
});

test('canales separados: beta no toca a real', async () => {
  const k = kv({ 'version:beta': { ...PUB, version: '1.1' }, 'version:real': PUB });
  assert.equal((await estadoVersion(k, 'beta', 'a@x.com')).disponible, '1.1');
  assert.equal((await estadoVersion(k, 'real', 'a@x.com')).disponible, '1.0');
});

test('se sirve la instalada; la disponible solo si se pide; otra no', async () => {
  const k = kv({ 'version:real': PUB });
  assert.deepEqual(await versionParaServir(k, 'real', 'a@x.com'), { version: '0.2' });
  assert.deepEqual(await versionParaServir(k, 'real', 'a@x.com', '1.0'), { version: '1.0' });
  assert.ok((await versionParaServir(k, 'real', 'a@x.com', '2.0') as any).error);
});

test('fijar sin sí: rechazado y no cambia nada', async () => {
  const k = kv({ 'version:real': PUB });
  const r: any = await fijarVersion(k, 'real', 'a@x.com', { version: '1.0' });
  assert.ok(r.error); assert.deepEqual(await versionParaServir(k, 'real', 'a@x.com'), { version: '0.2' });
});

test('actualizar, servir 1.0, volver atrás en 7 días, no después', async () => {
  const k = kv({ 'version:real': PUB });
  const r: any = await fijarVersion(k, 'real', 'a@x.com', { version: '1.0', confirmado: true }, D('2026-12-08'));
  assert.equal(r.ok, true); assert.equal(r.anterior, '0.2');
  assert.deepEqual(await versionParaServir(k, 'real', 'a@x.com'), { version: '1.0' });
  const e = await estadoVersion(k, 'real', 'a@x.com', D('2026-12-10'));
  assert.equal(e.disponible, undefined); assert.equal(e.puedeVolverA, '0.2');
  assert.ok(((await fijarVersion(k, 'real', 'a@x.com', { version: '0.2', confirmado: true }, D('2026-12-20'))) as any).error);
  const v: any = await fijarVersion(k, 'real', 'a@x.com', { version: '0.2', confirmado: true }, D('2026-12-12'));
  assert.equal(v.ok, true);
  assert.deepEqual(await versionParaServir(k, 'real', 'a@x.com'), { version: '0.2' });
});

test('no se puede saltar a una versión no publicada', async () => {
  const k = kv({ 'version:real': PUB });
  assert.ok(((await fijarVersion(k, 'real', 'a@x.com', { version: '3.0', confirmado: true })) as any).error);
});

test('cambios: partes y texto de la disponible', async () => {
  const k = kv({ 'version:real': PUB, 'cambios:1.0': { reglas: 'ID,Agente', tareas: 't', config: 'c', novedades: 'nov' } });
  const r: any = await cambiosDe(k, 'real', 'a@x.com', {});
  assert.deepEqual(r.partes, ['reglas', 'tareas', 'config', 'novedades']);
  assert.equal(((await cambiosDe(k, 'real', 'a@x.com', { parte: 'reglas' })) as any).texto, 'ID,Agente');
  assert.ok(((await cambiosDe(k, 'real', 'a@x.com', { version: '9.9' })) as any).error);
});

test('cliente nuevo tras el cambio de defecto recibe la nueva', async () => {
  const k = kv({ 'version:real': { ...PUB, porDefecto: '1.0' } });
  const e = await estadoVersion(k, 'real', 'nuevo@x.com');
  assert.equal(e.instalada, '1.0'); assert.equal(e.disponible, undefined);
});

test('avisoVersion: solo para métodos 0.x con versión disponible; Claire recibe el procedimiento', () => {
  const est = { disponible: '1.0', novedades: 'Equipo nuevo.', fechaLimite: '2027-01-07', vencida: false };
  assert.equal(avisoVersion('leo', '1.0', est), '');
  assert.equal(avisoVersion('leo', '0.2', { instalada: '0.2' }), '');
  const leo = avisoVersion('leo', '0.2', est);
  assert.match(leo, /dile a Claire "actualiza"/);
  assert.doesNotMatch(leo, /procedimiento/);
  const cl = avisoVersion('claire', '0.2', est);
  assert.match(cl, /v1\.0/); assert.match(cl, /«cambios»/); assert.match(cl, /2027-01-07/);
  assert.match(avisoVersion('claire', '0.2', { ...est, vencida: true }), /plazo para posponer terminó/);
});

test('avisoVersion: nunca en el método del Instalador (lo resuelve su paso 0b, #49)', () => {
  assert.equal(avisoVersion('instalador', '0.2', { disponible: '1.1', novedades: '', fechaLimite: '2027-01-10', vencida: false }), '');
});
