import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AVISO_DEV, separarDev } from '../src/espacio.ts';

const MET = 'Busca «Digital Brain — Configuración» en el proyecto Digital Brain. {"server": "carrear", "tools": ["licencia"]} Escribe «Instala CarrEar». Mira si hay uno llamado «CarrEar».';
test('el espacio Dev no nombra ningún documento, página ni conector de Staging', () => {
  const t = separarDev(MET).slice(AVISO_DEV.length);
  assert.doesNotMatch(t, /Digital Brain(?! Dev)/); assert.doesNotMatch(t, /"server": "carrear"/);
  assert.doesNotMatch(t, /Instala CarrEar(?! Dev)/); assert.match(t, /uno llamado «CarrEar Dev»/);
});
test('tampoco los documentos sueltos, el plugin ni las skills de Staging; correo y calendario, solo lectura', () => {
  const t = separarDev('«MAESTRO — Career Brain {n}», «Remuneración y negociaciones», «Seguimiento — <Proyecto>», «Bitácora multicanal — <Proyecto>», `CarrEar · Bitácora de pruebas`. La skill **carrear-instalar** del plugin carrear (en Beta, carrear-beta). Plugins › carrear (en Beta, carrear-beta) › Conectores › carrear › Conectar. {"server": "Gmail", "tools": ["search_threads", "trash_thread"]}, {"server": "Google Calendar", "tools": ["list_events", "delete_event"]}').slice(AVISO_DEV.length);
  assert.equal(t.split('Dev · ').length - 1, 5); assert.match(t, /\*\*carrear-dev-instalar\*\* del plugin carrear-dev\./); assert.match(t, /Plugins › carrear-dev › Conectores › carrear-dev › Conectar/);
  assert.doesNotMatch(t, /carrear-beta|trash_thread|delete_event|Dev · Dev/);
});
test('separar dos veces no duplica el «Dev»', () => { assert.doesNotMatch(separarDev(separarDev(MET)), /Dev Dev/); });
test('el aviso va primero y frena tareas y envíos', () => {
  assert.ok(separarDev(MET).startsWith('> **Estás en CarrEar Dev**')); assert.match(AVISO_DEV, /No crees, cambies ni borres tareas programadas/); assert.match(AVISO_DEV, /Nunca envíes nada/);
});
test('solo se aplica en lab y con espacio dev: Beta, Real y la cuenta de Eric reciben lo mismo que antes', () => {
  const s = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  assert.equal(s.split('separarDev(').length - 1, 1); assert.match(s, /args\?\.espacio === 'dev' \? separarDev\(sec\) : sec/);
  const lab = s.indexOf('if (esLab(env)) {\n    const rama'), usa = s.indexOf('separarDev('), v = s.indexOf('const v: any = await versionParaServir');
  assert.ok(lab > 0 && lab < usa && usa < v, 'fuera de la rama de lab');
});
