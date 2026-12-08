import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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
  for (const l of ['es', 'fr', 'en']) { assert.ok(e.aviso[l].includes(RUTA_SINCRONIZAR[l])); }
  assert.ok(e.aviso.fr.includes('Synchroniser'));
  assert.ok(estadoPlugin({ nombre: 'carrear-beta', version: '1.1.0' }).aviso.es.startsWith('Tu equipo CarrEar Beta'));
});

test('1.1.10 es más nueva que 1.1.4', () => {
  assert.equal(estadoPlugin({ nombre: 'carrear', version: '1.1.10' }).desactualizado, false);
});

// Firmas de Arquitecto y Versiones: la versión va copiada a mano en cada cascarón; si se separan, el aviso falla.
test('cada cascarón manda la versión de su plugin.json, y ningún plugin queda por debajo de la mínima', () => {
  const raiz = new URL('../../plugins/', import.meta.url);
  for (const dir of readdirSync(raiz)) {
    const pj = JSON.parse(readFileSync(new URL(`${dir}/.claude-plugin/plugin.json`, raiz), 'utf8'));
    const min = PLUGIN_MINIMO[pj.name];
    if (!min) continue;
    assert.equal(estadoPlugin({ nombre: pj.name, version: pj.version }).desactualizado, false, `${pj.name} ${pj.version} < ${min}`);
    for (const sk of readdirSync(new URL(`${dir}/skills/`, raiz))) {
      const t = readFileSync(new URL(`${dir}/skills/${sk}/SKILL.md`, raiz), 'utf8');
      const m = t.match(/"plugin": \{"nombre": "([^"]+)", "version": "([^"]+)"\}/);
      if (!m) continue; // hola e instalar-humo no llaman a licencia con plugin
      assert.equal(m[1], pj.name, `${dir}/${sk}: nombre`); assert.equal(m[2], pj.version, `${dir}/${sk}: versión`);
    }
  }
});
