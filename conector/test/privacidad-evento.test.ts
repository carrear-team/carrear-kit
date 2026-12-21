// /privacidad/ y /condiciones/ (Eric, 21-dic-2026; texto de la DPO; m-20261221-web-de-real-antes-del-8-ene-el-alta-de-e):
// alta propia en el formulario de un evento, EXATEC Francia solo con permiso, Microsoft Forms como encargado y soporte@ como contacto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (f: string) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const priv = leer('privacidad/index.html');
const cond = leer('condiciones/index.html');

test('privacidad: sección del formulario de un evento en es, en y fr', () => {
  assert.match(priv, /<h3 id="evento">Si te registraste tú en el formulario de un evento<\/h3>/);
  assert.match(priv, /<h3 id="event">If you signed up yourself in an event form<\/h3>/);
  assert.match(priv, /<h3 id="evenement">Si vous vous êtes inscrit vous-même via le formulaire d’un événement<\/h3>/);
  assert.match(priv, /solo si marcaste la casilla de permiso, le damos tu nombre y tu Gmail a EXATEC Francia/);
  assert.match(priv, /Base: tu consentimiento \(art\. 6\.1\.a\)/);
  assert.match(priv, /Retirarlo no cambia tu licencia/);
});

test('privacidad: tablas 3, 4 y 6 al día (origen, finalidad con consentimiento, Microsoft y no Google Forms)', () => {
  assert.match(priv, /la persona que te regaló la licencia o tú, en el formulario de un evento<\/td>/);
  assert.match(priv, /<tr><td>Compartir tu nombre y tu Gmail con EXATEC Francia, solo si lo permites en el formulario del evento<\/td><td>Consentimiento \(art\. 6\.1\.a\)/);
  assert.match(priv, /<tr><td>Microsoft \(Microsoft Forms, Microsoft 365 de la empresa\)<\/td><td>Aloja el formulario de registro de eventos<\/td>/);
  assert.doesNotMatch(priv, /Google Forms/);
});

test('contacto: soporte@ en privacidad y condiciones; hello@ solo como remitente real de los correos (Bird)', () => {
  for (const [n, h] of [['privacidad', priv], ['condiciones', cond]] as const) {
    assert.match(h, /mailto:soporte@carrearworks\.com/, n);
    const resto = h.replace('Envía los correos del servicio desde hello@carrearworks.com', '');
    assert.doesNotMatch(resto, /hello@carrearworks\.com/, n);
  }
});
