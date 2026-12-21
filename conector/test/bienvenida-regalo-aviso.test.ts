// Bienvenida de licencia regalo: el aviso de privacidad es verdadero tanto para quien la pidió en un formulario
// (sesión EXATEC, 8-ene-2027) como para quien se la regalaron (firma DPO, m-20261221-web-de-real-antes-del-8-ene-el-alta-de-e).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarCorreo } from '../src/correo.ts';

const lic = (lang: string) => ({ estado: 'activa', addons: [], hasta: '2027-02-07', origen: 'regalo', lang, updatedAt: 'x' } as any);
const BASE = 'https://mycarrear.com';

test('es/fr/en: el aviso cubre las dos vías y ya no afirma que «alguien te regaló» la licencia', () => {
  const casos: [string, RegExp, RegExp][] = [
    ['es', /la pediste tú en un formulario o alguien nos la dio para regalártela/, /alguien te regaló una licencia/],
    ['fr', /vous l’avez demandée dans un formulaire, ou une personne nous l’a donnée pour vous l’offrir/, /une personne vous a offert une licence/],
    ['en', /you asked for it in a form, or someone gave it to us for you/, /someone gave you a CarrEar licence as a gift/],
  ];
  for (const [lang, si, no] of casos) {
    const { html } = armarCorreo('bienvenida', lic(lang), BASE);
    assert.match(html, si, lang); assert.doesNotMatch(html, no, lang);
    assert.match(html, /https:\/\/mycarrear\.com\/privacidad\//, lang);
  }
});
