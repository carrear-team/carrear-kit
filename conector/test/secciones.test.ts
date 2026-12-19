import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seccion, nucleoDe } from '../src/secciones.ts';

const VIEJO = 'cabecera\n## Quién eres\nyo\n## Catálogo de reglas de X\nlargo\n## Modo A\naaa';
const NUEVO = 'cabecera\n<!-- nucleo-chat: Quién eres | Paso 0 -->\n## Quién eres\nyo\n## Paso 0 — Antes de nada\ncero\n## Modo A (correo)\naaa\n## Catálogo de reglas de X\nlargo\n## Nunca\nno';

test('método viejo (sin marca): igual que siempre, sin BAJO_DEMANDA', () => {
  const r = seccion(VIEJO)!;
  assert.match(r, /## Quién eres/); assert.match(r, /## Modo A/); assert.doesNotMatch(r, /Catálogo/);
  assert.equal(nucleoDe('cabecera'), null);
});

test('método con núcleo: solo el núcleo y el índice de lo demás', () => {
  const r = seccion(NUEVO, undefined, 'claire')!;
  assert.match(r, /## Quién eres\nyo/); assert.match(r, /## Paso 0 — Antes de nada\ncero/);
  assert.doesNotMatch(r, /aaa|largo|\nno$/);
  assert.match(r, /## Secciones bajo demanda/); assert.match(r, /agente: «claire»/);
  for (const t of ['- Modo A (correo)', '- Catálogo de reglas de X', '- Nunca']) assert.ok(r.includes(t), t);
});

test('con paso: la sección pedida; con «*»: el método entero; si no existe: null', () => {
  assert.match(seccion(NUEVO, 'modo a')!, /aaa/);
  assert.equal(seccion(NUEVO, '*'), NUEVO);
  assert.equal(seccion(NUEVO, 'no existe'), null);
});
