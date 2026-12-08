import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoPlugin, PLUGIN_MINIMO, RUTA_SINCRONIZAR } from '../src/plugin.ts';

test('sin plugin o desconocido: no dice nada (página, tareas, cascarones antiguos)', () => {
  assert.equal(estadoPlugin(undefined), null);
  assert.equal(estadoPlugin({}), null);
  assert.equal(estadoPlugin({ nombre: 'otro', version: '1.0.0' }), null);
  assert.equal(estadoPlugin({ nombre: 'carrear', version: 'abc' }), null);
});

test('al día o más nuevo: sin aviso', () => {
  for (const [n, v] of Object.entries(PLUGIN_MINIMO)) {
    const e = estadoPlugin({ nombre: n, version: v });
    assert.equal(e.desactualizado, false); assert.equal(e.aviso, undefined);
    assert.equal(estadoPlugin({ nombre: n, version: v + '.1' }).desactualizado, false);
  }
  assert.equal(estadoPlugin({ nombre: 'CarrEar', version: '9.0' }).desactualizado, false);
});

test('viejo: aviso en es, fr y en con la ruta de sincronizar', () => {
  const e = estadoPlugin({ nombre: 'carrear', version: '1.1.1' });
  assert.equal(e.desactualizado, true); assert.equal(e.minima, PLUGIN_MINIMO.carrear);
  for (const l of ['es', 'fr', 'en']) { assert.ok(e.aviso[l].includes(RUTA_SINCRONIZAR[l])); assert.ok(e.aviso[l].includes('1.1.1')); }
  assert.ok(e.aviso.fr.includes('Synchroniser'));
  assert.ok(estadoPlugin({ nombre: 'carrear-beta', version: '1.1.0' }).aviso.es.startsWith('Tu plugin CarrEar Beta'));
});

test('1.1.10 es más nueva que 1.1.4', () => {
  assert.equal(estadoPlugin({ nombre: 'carrear', version: '1.1.10' }).desactualizado, false);
});
