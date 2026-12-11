// Puerta de no regresión de carrear-kit (1.3; decisión de Eric 11-dic 17:53). Pareja de generador/regresion_check.py
// de carrear-fuente: por cada arreglo ya publicado del kit, una comprobación concreta de que sigue en esta rama.
// Cada arreglo nuevo del kit añade aquí su línea en la misma PR que lo construye. Corre con `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { claveLic, canalDe } from '../src/web.ts';
import { PLUGIN_MINIMO, estadoPlugin } from '../src/plugin.ts';

const K = new URL('../../', import.meta.url).pathname; // raíz de carrear-kit
const leer = (p: string) => readFileSync(K + p, 'utf8');
const WEB = 'conector/src/web.ts', IDX = 'conector/src/index.ts', COR = 'conector/src/correo.ts', HTML = 'conector/public/index.html';
const HUMO = 'plugins/carrear-humo', BETA = 'plugins/carrear-beta';

// id → [archivo, patrón, qué protege]
export const ARREGLOS: Record<string, [string, RegExp, string][]> = {
  'kit#5 B8': [[`${HUMO}/skills/carrear-instalar-humo/SKILL.md`, /Paso 1 — Proyecto «Digital Brain»/, 'el instalador comprueba que el chat vive en el proyecto'],
    [`${BETA}/skills/carrear-instalar/SKILL.md`, /instrucciones` del conector CarrEar con `\{"agente": "instalador"\}/, 'instalador versionado por el conector']],
  'kit#8 B9': [['conector/src/plugin.ts', /export const PLUGIN_MINIMO/, 'versión mínima del plugin'],
    [IDX, /estadoPlugin/, '«licencia» avisa de plugin viejo']],
  'kit#9': [[HTML, /Con el plan gratuito de Claude el uso es limitado/, 'plan de pago recomendado (es), sin decir que Free no instala'],
    [HTML, /On Claude’s free plan usage is limited/, 'plan de pago recomendado (en)'],
    [HTML, /<section id="thanks"[^>]*data-lenis-prevent/, 'la página de gracias baja con la rueda (#15)'],
    ['conector/public/video/install-es.mp4', /[\s\S]/, 'vídeo de instalación es'],
    ['conector/public/video/install-en.mp4', /[\s\S]/, 'vídeo de instalación en'],
    ['conector/public/video/install-fr.mp4', /[\s\S]/, 'vídeo de instalación fr']],
  'kit#13': [[HTML, /Un solo Gmail para todo/, 'aviso «un solo Gmail» (es)'], [HTML, /Un seul Gmail pour tout/, 'aviso (fr)'],
    [HTML, /One Gmail for everything/, 'aviso (en)']],
  'kit#19': [['.claude-plugin/marketplace.json', /"name": "carrear"[\s\S]*"name": "carrear-beta"/, 'nombres como en la tienda']],
  'kit#18': [[IDX, /x\.name !== 'empresa' \|\| esEquipo\(env, email\)/, '«empresa» solo para EQUIPO'],
    [IDX, /\(x\.name !== 'estado' && x\.name !== 'mejora'\) \|\| veEstado/, '«estado» y «mejora» solo para EQUIPO']],
  'kit#10': [[WEB, /REFRESCO_MS = 6 \* 3600 \* 1000/, 'la licencia de pago se revalida en Stripe cada 6 h']],
  'kit#22 regalo': [[IDX, /origen: 'regalo'/, '«licencia» distingue el regalo'],
    [WEB, /regaloVigente = canalDe\(env\) === 'real'/, 'regalo sin Stripe solo en Real']],
  'kit#26': [[WEB, /export function claveLic/, 'licencias por canal'],
    [COR, /email\.includes\(':'\)\) continue/, 'en Real los correos no tocan claves de otro canal'],
    [COR, /if \(!key\) return \{ ok: false, motivo: 'sin BIRD_API_KEY' \}/, 'sin BIRD_API_KEY no se manda nada'],
    [COR, /Cada correo se manda una sola vez/, 'cada correo una sola vez (marca mail:)']],
  'Stripe prueba': [[WEB, /function esPrueba\(env: WebEnv\) \{ return \/\^\(sk\|rk\)_test_\//, 'solo claves de prueba'],
    [WEB, /if \(ev\.livemode\) return new Response\('solo modo prueba'/, 'los eventos en vivo se descartan']],
};

// Lo que no vive en este repositorio, con su motivo.
export const NO_COMPROBABLE: Record<string, string> = {
  'Leo antidup WhatsApp (lab-20261126-leo-antidup)': 'Worker y Vigía de WhatsApp de la cuenta Lab: no están en carrear-kit ni en carrear-fuente',
  'Leo reintento Bird WhatsApp (p-cto-wa-reintento-20261126)': 'mismo Worker de WhatsApp de Lab, fuera de los repositorios',
  'p-0342 dominio del conector': 'configuración de rutas y DNS en Cloudflare (no en wrangler.toml de este repositorio)',
};

function falta(textos: Record<string, string> = {}) {
  const out: string[] = [];
  for (const [id, cs] of Object.entries(ARREGLOS)) for (const [a, rx, que] of cs) {
    const t = a in textos ? textos[a] : existsSync(K + a) ? (a.endsWith('.mp4') ? 'x' : leer(a)) : null;
    if (t === null) out.push(`${id}: no existe ${a} (${que})`);
    else if (!rx.test(t)) out.push(`${id}: falta en ${a} · ${que}`);
  }
  return out;
}

test('regresión: cada arreglo publicado del kit sigue en esta rama', () => {
  assert.deepEqual(falta(), []);
});

test('regresión: cada comprobación salta de verdad si se quita su patrón', () => {
  for (const [id, cs] of Object.entries(ARREGLOS)) for (const [a, rx] of cs) {
    const roto = a.endsWith('.mp4') ? '' : leer(a).replace(new RegExp(rx.source, 'g'), '');
    assert.ok(falta({ [a]: roto }).some((m) => m.startsWith(id + ':') && m.includes(a)), `${id} no salta en ${a}`);
  }
});

test('regresión #26: claves de licencia por canal (Real lic:, Beta lic:beta:, Lab lic:lab:)', () => {
  assert.equal(claveLic({}, 'A@x.com'), 'lic:a@x.com');
  assert.equal(claveLic({ CANAL: 'beta' }, 'a@x.com'), 'lic:beta:a@x.com');
  assert.equal(claveLic({ CANAL: 'lab' }, 'a@x.com'), 'lic:lab:a@x.com');
  assert.equal(canalDe({ CANAL: 'otro' }), 'real');
});

test('regresión B9: cada cascarón manda su versión, igual a la de su plugin.json y no menor que la mínima', () => {
  for (const [dir, nombre] of [[HUMO, 'carrear'], [BETA, 'carrear-beta']] as const) {
    const v = JSON.parse(leer(`${dir}/.claude-plugin/plugin.json`)).version;
    const skills = ['claire', 'helena', 'leo', 'marco', 'maya', 'nina'].map((a) => `${dir}/skills/carrear-${a}/SKILL.md`);
    for (const s of skills) assert.ok(leer(s).includes(`{"plugin": {"nombre": "${nombre}", "version": "${v}"}}`), `${s} no manda ${nombre} ${v}`);
    assert.equal(estadoPlugin({ nombre, version: v })?.aviso ?? null, null, `${nombre} ${v} está por debajo de ${PLUGIN_MINIMO[nombre]}`);
  }
});
