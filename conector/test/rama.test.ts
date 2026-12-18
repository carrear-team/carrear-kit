// Candado de despliegue por rama (m-20261217-candado-despliegue-y-recarga-reglas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidir } from '../scripts/rama.mjs';

const ok = { head: 'a1', origen: 'a1', limpio: true, ci: false };

test('Beta desde main se para (incidente del 16-dic)', () => {
  assert.equal(decidir({ ...ok, canal: 'beta', rama: 'main' }).ok, false);
});
test('Real desde beta o main se para', () => {
  assert.equal(decidir({ ...ok, canal: 'real', rama: 'beta' }).ok, false);
  assert.equal(decidir({ ...ok, canal: 'real', rama: 'main' }).ok, false);
});
test('Beta desde beta al día y limpia pasa; Real desde real también', () => {
  assert.equal(decidir({ ...ok, canal: 'beta', rama: 'beta' }).ok, true);
  assert.equal(decidir({ ...ok, canal: 'real', rama: 'real' }).ok, true);
});
test('Rama correcta pero atrasada o con cambios se para', () => {
  assert.equal(decidir({ ...ok, canal: 'beta', rama: 'beta', origen: 'b2' }).ok, false);
  assert.equal(decidir({ ...ok, canal: 'beta', rama: 'beta', limpio: false }).ok, false);
});
test('Workers Builds en su rama pasa; en otra rama (vista previa) se para', () => {
  assert.equal(decidir({ canal: 'beta', rama: 'beta', ci: true }).ok, true);
  assert.equal(decidir({ canal: 'beta', rama: 'dev2/x', ci: true }).ok, false);
});
test('Lab no tiene candado; canal desconocido se para', () => {
  assert.equal(decidir({ ...ok, canal: 'lab', rama: 'main' }).ok, true);
  assert.equal(decidir({ ...ok, canal: 'staging', rama: 'beta' }).ok, false);
});
