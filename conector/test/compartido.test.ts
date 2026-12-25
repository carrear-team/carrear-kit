import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mejora, sensible, espera, CANDADO_H } from '../src/compartido.ts';

// GitHub falso, como el de verdad: un archivo con sha; PUT exige el sha vigente (409 si no) o 422 si se crea sin sha y ya
// existe. Por encima de 1 MiB, GET de contents devuelve `content: ""` y `encoding: "none"` (docs de GitHub, «Get repository
// content») y el contenido solo sale por git/blobs/{sha} con Accept raw. Los blobs son inmutables: se guardan por sha.
const MIB = 1024 * 1024;
function gh() {
  const st = {
    content: null as string | null, sha: 0, puts: 0, gets: 0, blobs: 0, putsArchivo: 0,
    archivo: null as string | null, archivoError: 0, blobVacio: false, conflictoUnaVez: false, siempre409: false, error422: false,
    antesDePut: null as null | (() => void),
  };
  const hist = new Map<string, string>();
  const shaDe = () => 's' + st.sha;
  const obj = (txt: string, sha: string) => {
    hist.set(sha, txt);
    const size = Buffer.byteLength(txt, 'utf8'), grande = size > MIB;
    return Response.json({ type: 'file', size, sha, encoding: grande ? 'none' : 'base64', content: grande ? '' : Buffer.from(txt, 'utf8').toString('base64'),
      git_url: `https://api.github.com/repos/carrear-team/carrear-estado/git/blobs/${sha}` });
  };
  const f = (async (u: string, o: any = {}) => {
    assert.equal(o.headers.Authorization, 'Bearer w');
    const m = u.match(/repos\/carrear-team\/carrear-estado\/(?:contents\/(mejoras|mejoras-archivo)\.json|git\/blobs\/([^/?]+))$/);
    assert.ok(m, 'URL inesperada: ' + u);
    const get = !o.method || o.method === 'GET';
    if (m[2]) {
      assert.ok(get); st.blobs++;
      assert.equal(o.headers.Accept, 'application/vnd.github.raw');
      const t = hist.get(m[2]);
      return t === undefined ? new Response('nf', { status: 404 }) : new Response(st.blobVacio ? '' : t);
    }
    if (m[1] === 'mejoras-archivo') {
      if (!get) { st.putsArchivo++; return new Response('prohibido', { status: 403 }); }
      if (st.archivoError) return new Response('caído', { status: st.archivoError });
      return st.archivo === null ? new Response('nf', { status: 404 }) : obj(st.archivo, 'a' + Buffer.byteLength(st.archivo));
    }
    if (get) { st.gets++; return st.content === null ? new Response('nf', { status: 404 }) : obj(st.content, shaDe()); }
    const b = JSON.parse(o.body); st.puts++;
    if (st.antesDePut) { const h = st.antesDePut; st.antesDePut = null; h(); }
    if (st.error422) return Response.json({ message: 'Validation Failed', errors: [{ message: 'demasiado grande' }] }, { status: 422 });
    if (st.siempre409 || st.conflictoUnaVez) { st.conflictoUnaVez = false; st.sha++; return Response.json({ message: 'is at x but expected y' }, { status: 409 }); }
    if (st.content === null && b.sha) return new Response('x', { status: 409 });
    if (st.content !== null && !b.sha) return Response.json({ message: '"sha" wasn\'t supplied.' }, { status: 422 });
    if (st.content !== null && b.sha !== shaDe()) return Response.json({ message: 'is at ' + shaDe() + ' but expected ' + b.sha }, { status: 409 });
    st.content = new TextDecoder().decode(Uint8Array.from(atob(b.content), (c) => c.charCodeAt(0))); st.sha++;
    return Response.json({ content: { sha: shaDe() } });
  }) as any;
  return { st, f, doc: () => JSON.parse(st.content!) };
}
// Esperas entre reintentos: en las pruebas no se duerme, se anotan.
const esperas: number[] = [];
const DORMIR = async (ms: number) => { esperas.push(ms); };
const ENV = { ESTADO_TOKEN: 'w', DECISORES: 'eric@x.com' };
const T0 = new Date('2026-12-09T12:00:00Z');
const A = 'ana@x.com', B = 'bob@x.com', ERIC = 'eric@x.com';

test('filtro sensible: correo, teléfono, IBAN, importe; texto normal pasa', () => {
  assert.equal(sensible('escríbele a ana@x.com'), 'un correo');
  assert.equal(sensible('llama al +33 6 12 34 56 78'), 'un teléfono o número largo');
  assert.equal(sensible('FR76 3000 6000 0112 3456 7890 189'), 'un teléfono o número largo');
  assert.equal(sensible('cuesta 300 €'), 'un importe');
  assert.equal(sensible('EUR 40'), 'un importe');
  assert.equal(sensible('P-0067 pide la firma de p-0341 en la 1.1 (commit b8d1f38)'), null);
});

test('sin token: error claro, no toca GitHub', async () => {
  const r = await mejora({}, { accion: 'listar' }, A, (() => { throw new Error('no'); }) as any, T0);
  assert.match(r.error!, /ESTADO_TOKEN/);
});

test('pedir → comentar → firmar → ver, cada escritura con su autor', async () => {
  const g = gh();
  let r = await mejora(ENV, { accion: 'pedir', titulo: 'Firmas desde cualquier cuenta', texto: 'ver doc de arquitectura', agente: 'CTO' }, A, g.f, T0);
  assert.match(r.texto!, /m-20261209-firmas-desde-cualquier-cuenta/);
  const id = 'm-20261209-firmas-desde-cualquier-cuenta';
  r = await mejora(ENV, { accion: 'pedir', titulo: 'Firmas desde cualquier cuenta' }, B, g.f, T0);
  assert.match(r.error!, /Ya existe/);
  await mejora(ENV, { accion: 'comentar', id, texto: 'ojo con el candado' }, B, g.f, T0);
  r = await mejora(ENV, { accion: 'firmar', id, ok: true }, B, g.f, T0);
  assert.match(r.error!, /agente/);
  await mejora(ENV, { accion: 'firmar', id, agente: 'Arquitecto', ok: true, texto: 'encaja' }, B, g.f, T0);
  const m = g.doc().mejoras[id];
  assert.equal(m.por, A);
  assert.deepEqual(m.historial.map((e: any) => [e.cuenta, e.tipo]), [[A, 'pedido'], [B, 'comentario'], [B, 'firma ✓']]);
  assert.equal(m.firmas.Arquitecto.cuenta, B);
  r = await mejora(ENV, { accion: 'ver', id }, A, g.f, T0);
  assert.match(r.texto!, /Arquitecto ✓/); assert.match(r.texto!, /bob@x\.com/);
});

test('rechaza textos sensibles y no escribe', async () => {
  const g = gh();
  const r = await mejora(ENV, { accion: 'pedir', titulo: 'Contactar a ana@x.com' }, A, g.f, T0);
  assert.match(r.error!, /correo/); assert.equal(g.st.puts, 0);
});

test('decidir: solo DECISORES', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-x', titulo: 'X' }, A, g.f, T0);
  let r = await mejora(ENV, { accion: 'decidir', id: 'm-x', decision: 'aprobada' }, A, g.f, T0);
  assert.match(r.error!, /Solo Eric/);
  r = await mejora(ENV, { accion: 'decidir', id: 'm-x', decision: 'aprobada' }, ERIC, g.f, T0);
  assert.match(r.texto!, /aprobada/); assert.equal(g.doc().mejoras['m-x'].estado, 'aprobada');
});

test('candado: una cuenta a la vez, renovar, soltar, caducar, terminar', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-c', titulo: 'C' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-c', decision: 'aprobada' }, ERIC, g.f, T0);
  let r = await mejora(ENV, { accion: 'tomar', id: 'm-c', agente: 'CTO' }, A, g.f, T0);
  assert.match(r.texto!, /Tomado/); assert.equal(g.doc().mejoras['m-c'].estado, 'en construcción');
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, B, g.f, T0);
  assert.match(r.error!, /🔒.*ana@x\.com.*No la toques/);
  r = await mejora(ENV, { accion: 'soltar', id: 'm-c' }, B, g.f, T0);
  assert.match(r.error!, /Solo ana@x\.com/);
  r = await mejora(ENV, { accion: 'terminar', id: 'm-c', texto: 'PR #9' }, B, g.f, T0);
  assert.match(r.error!, /Solo ana@x\.com/);
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, A, g.f, new Date(T0.getTime() + 3600e3));
  assert.match(r.texto!, /Renovado/);
  // caduca: otra cuenta puede tomarla pasadas 48 h sin renovar
  const tarde = new Date(T0.getTime() + (CANDADO_H + 2) * 3600e3);
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, B, g.f, tarde);
  assert.match(r.texto!, /Tomado/);
  r = await mejora(ENV, { accion: 'terminar', id: 'm-c' }, B, g.f, tarde);
  assert.match(r.error!, /evidencia/);
  r = await mejora(ENV, { accion: 'terminar', id: 'm-c', texto: 'carrear-kit PR #12' }, B, g.f, tarde);
  assert.match(r.texto!, /hecha/);
  const m = g.doc().mejoras['m-c'];
  assert.equal(m.estado, 'hecha'); assert.equal(m.candado, null);
  r = await mejora(ENV, { accion: 'tomar', id: 'm-c' }, A, g.f, tarde);
  assert.match(r.error!, /hecha/);
});

test('Eric puede soltar el candado de otro', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-e', titulo: 'E' }, A, g.f, T0);
  await mejora(ENV, { accion: 'tomar', id: 'm-e' }, A, g.f, T0);
  const r = await mejora(ENV, { accion: 'soltar', id: 'm-e', texto: 'la retomo yo' }, ERIC, g.f, T0);
  assert.match(r.texto!, /soltado/);
});

test('conflicto de escritura: relee y reintenta sin perder el cambio', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-r', titulo: 'R' }, A, g.f, T0);
  g.st.conflictoUnaVez = true;
  const r = await mejora(ENV, { accion: 'comentar', id: 'm-r', texto: 'hola' }, B, g.f, T0, DORMIR);
  assert.match(r.texto!, /Comentario guardado/);
  assert.equal(g.doc().mejoras['m-r'].historial.length, 2);
});

test('listar con filtro', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-1', titulo: 'Uno' }, A, g.f, T0);
  await mejora(ENV, { accion: 'pedir', id: 'm-2', titulo: 'Dos' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-2', decision: 'aparcada' }, ERIC, g.f, T0);
  let r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.texto!, /Mejoras \(2\)/);
  r = await mejora(ENV, { accion: 'listar', estado: 'abierta' }, B, g.f, T0);
  assert.match(r.texto!, /Uno/); assert.doesNotMatch(r.texto!, /Dos/);
});

// Antes daba un verde falso: el GitHub falso devolvía el contenido entero en base64 aunque pasara de 1 MiB, cosa que GitHub
// no hace. Ahora el falso devuelve `content: ""` como el de verdad, y la prueba cubre lectura (blob) y escritura.
test('archivo grande (más de 1 MB): se lee por el blob y escribir no revienta la pila (incidencias 16-dic y 25-dic)', async () => {
  const g = gh();
  const mejoras: any = {};
  for (let i = 0; i < 400; i++) mejoras['m-' + i] = { id: 'm-' + i, titulo: 'Mejora ' + i, estado: 'abierta', creada: T0.toISOString(), por: A, candado: null, firmas: {}, historial: Array.from({ length: 6 }, () => ({ at: T0.toISOString(), cuenta: A, tipo: 'comentario', texto: 'ñ'.repeat(400) })) };
  g.st.content = JSON.stringify({ version: 1, mejoras }, null, 2) + '\n';
  assert.ok(Buffer.byteLength(g.st.content) > MIB);
  const r = await mejora(ENV, { accion: 'comentar', id: 'm-7', texto: 'sigue funcionando con acentos: ñ é ü' }, B, g.f, T0);
  assert.ok(g.st.blobs >= 1, 'debió leer el blob');
  assert.equal(r.error, undefined);
  assert.match(r.texto!, /Comentario guardado en m-7/);
  assert.equal(g.doc().mejoras['m-7'].historial.at(-1).texto, 'sigue funcionando con acentos: ñ é ü');
  assert.equal(Object.keys(g.doc().mejoras).length, 400);
});

test('pipeline por etapas: aprobar → por construir, terminar → probándose en Lab, etapa con evidencia, listar por etapa', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-pipe', titulo: 'Pipe' }, A, g.f, T0);
  let r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'por construir', texto: 'x' }, A, g.f, T0);
  assert.match(r.error!, /abierta: no tiene etapa/);
  await mejora(ENV, { accion: 'decidir', id: 'm-pipe', decision: 'aprobada' }, ERIC, g.f, T0);
  assert.equal(g.doc().mejoras['m-pipe'].etapa, 'por construir');
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'lista para Beta', texto: 'PR 1' }, A, g.f, T0);
  assert.match(r.error!, /termínala/);
  await mejora(ENV, { accion: 'tomar', id: 'm-pipe' }, A, g.f, T0);
  await mejora(ENV, { accion: 'terminar', id: 'm-pipe', texto: 'PR 1 fusionada' }, A, g.f, T0);
  assert.equal(g.doc().mejoras['m-pipe'].etapa, 'probándose en Lab');
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'lista para beta' }, B, g.f, T0);
  assert.match(r.error!, /evidencia/);
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'Lista para Beta', texto: 'probada en Lab' }, B, g.f, T0);
  assert.match(r.texto!, /probándose en Lab → lista para Beta/);
  r = await mejora(ENV, { accion: 'etapa', id: 'm-pipe', etapa: 'a la luna', texto: 'x' }, B, g.f, T0);
  assert.match(r.error!, /debe ser una de/);
  r = await mejora(ENV, { accion: 'listar', etapa: 'lista para Beta' }, B, g.f, T0);
  assert.match(r.texto!, /m-pipe.*etapa: lista para Beta/);
  r = await mejora(ENV, { accion: 'listar', etapa: 'en Real' }, B, g.f, T0);
  assert.match(r.texto!, /No hay mejoras en la etapa «en Real»/);
  assert.match(g.doc().mejoras['m-pipe'].historial.at(-1).tipo, /^etapa: probándose en Lab → lista para Beta$/);
});

test('estado › liberaciones: tabla del pipeline y hechas viejas sin etapa', async () => {
  const { porEtapa } = await import('../src/compartido.ts');
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-a', titulo: 'A' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-a', decision: 'aprobada' }, ERIC, g.f, T0);
  await mejora(ENV, { accion: 'pedir', id: 'm-b', titulo: 'B' }, A, g.f, T0);
  await mejora(ENV, { accion: 'decidir', id: 'm-b', decision: 'aprobada' }, ERIC, g.f, T0);
  await mejora(ENV, { accion: 'tomar', id: 'm-b' }, A, g.f, T0);
  await mejora(ENV, { accion: 'terminar', id: 'm-b', texto: 'PR 2' }, A, g.f, T0);
  const d = g.doc(); d.mejoras['m-vieja'] = { ...d.mejoras['m-b'], id: 'm-vieja', titulo: 'Vieja' }; delete d.mejoras['m-vieja'].etapa; g.st.content = JSON.stringify(d);
  const txt = await porEtapa(ENV as any, g.f, T0);
  assert.match(txt, /\| por construir \| probándose en Lab \| lista para Beta \| probándose en Beta \| lista para Real \| en Real \|/);
  assert.match(txt, /\| 1 \| 1 \| 0 \| 0 \| 0 \| 0 \|/);
  assert.match(txt, /### probándose en Lab \(1\)\n- `m-b`/);
  assert.match(txt, /hechas sin etapa.*\(1\)[^\n]*\n- `m-vieja`/);
});

// --- registro de más de 1 MB, archivo de cerradas y conflictos (25-dic-2026, opción C) ------------------------------
const grande = (n = 330) => {
  const mejoras: any = {};
  for (let i = 0; i < n; i++) mejoras['m-' + i] = { id: 'm-' + i, titulo: 'Mejora ' + i, estado: i % 2 ? 'hecha' : 'abierta', creada: T0.toISOString(), por: A, candado: null, firmas: {},
    historial: Array.from({ length: 6 }, () => ({ at: T0.toISOString(), cuenta: A, tipo: 'comentario', texto: 'x'.repeat(500) })) };
  return JSON.stringify({ version: 1, mejoras }, null, 2) + '\n';
};

test('(a) contents con content vacío por encima de 1 MB: listar, ver, comentar y «estado» leen por git/blobs/{sha}', async () => {
  const { porEtapa } = await import('../src/compartido.ts');
  const g = gh(); g.st.content = grande();
  assert.ok(Buffer.byteLength(g.st.content) > MIB);
  let r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.equal(r.error, undefined); assert.match(r.texto!, /# Mejoras \(330\)/);
  r = await mejora(ENV, { accion: 'ver', id: 'm-3' }, B, g.f, T0);
  assert.match(r.texto!, /Mejora 3/);
  r = await mejora(ENV, { accion: 'comentar', id: 'm-3', texto: 'grande y vivo' }, B, g.f, T0);
  assert.match(r.texto!, /Comentario guardado en m-3/);
  assert.equal(g.doc().mejoras['m-3'].historial.at(-1).texto, 'grande y vivo');
  assert.equal(Object.keys(g.doc().mejoras).length, 330);
  assert.match(await porEtapa(ENV as any, g.f, T0), /330 mejoras/);
  assert.ok(g.st.blobs >= 4);
});

test('(a) si el blob también llega vacío: error claro con el tamaño, nunca «Unexpected end of JSON input»', async () => {
  const g = gh(); g.st.content = grande(); g.st.blobVacio = true;
  const r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.error!, /registro ilegible/); assert.match(r.error!, /\d{7} bytes/);
  assert.doesNotMatch(r.error!, /Unexpected end of JSON/);
  assert.equal(g.st.puts, 0);
});

test('aviso de tamaño a partir de UMBRAL_AVISO_BYTES (~900 KB): una línea; a 810 KB no sale (retoque de Revisión)', async () => {
  const g = gh(); g.st.content = grande(200);
  let kb = Buffer.byteLength(g.st.content) / 1024; assert.ok(kb > 723 && kb < 900, 'kb ' + kb);
  let r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.doesNotMatch(r.texto!, /⚠️ mejoras\.json pesa/);
  g.st.content = grande(250); kb = Buffer.byteLength(g.st.content) / 1024; assert.ok(kb > 900 && kb < 1024, 'kb ' + kb);
  r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.texto!, /\n⚠️ mejoras\.json pesa \d+ KB \(aviso a partir de 900 KB\)/);
  const { UMBRAL_AVISO_BYTES } = await import('../src/compartido.ts');
  assert.equal(UMBRAL_AVISO_BYTES, 900 * 1024);
});

test('JSON no válido: el error da solo posición y tamaño, nunca un trozo del texto (retoque de la DPO)', async () => {
  const g = gh(); g.st.content = '{"version": 1, "mejoras": {"m-a": SECRETO-de-ana }}';
  let r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.error!, /registro ilegible: mejoras\.json \(\d+ bytes\), JSON no válido/);
  assert.doesNotMatch(r.error!, /SECRETO|ana|mejoras": \{|is not valid JSON/);
  g.st.content = '{"version": 1, "mejoras": {},}';
  r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.error!, /JSON no válido en la posición 29 \(línea 1, columna 30\)/);
  assert.doesNotMatch(r.error!, /double-quoted|property/);
});

test('mejoras-archivo.json caído (5xx o JSON roto): pedir, listar y escribir siguen, con una línea de aviso; «ver» de un id ausente lo dice claro (retoque de Revisión)', async () => {
  for (const romper of [(g: any) => { g.st.archivoError = 502; }, (g: any) => { g.st.archivo = '{"version":1,"archivadas": SECRETO'; }]) {
    const g = gh();
    await mejora(ENV, { accion: 'pedir', id: 'm-viva', titulo: 'Viva' }, A, g.f, T0);
    romper(g);
    let r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
    assert.match(r.texto!, /# Mejoras \(1\)/); assert.match(r.texto!, /\n⚠️ No pude leer mejoras-archivo\.json/); assert.doesNotMatch(r.texto!, /SECRETO/);
    r = await mejora(ENV, { accion: 'pedir', titulo: 'Nueva con archivo caído' }, A, g.f, T0);
    assert.match(r.texto!, /Mejora creada/); assert.match(r.texto!, /⚠️ No pude leer mejoras-archivo\.json/);
    r = await mejora(ENV, { accion: 'comentar', id: 'm-viva', texto: 'sigo' }, B, g.f, T0);
    assert.match(r.texto!, /Comentario guardado/);
    assert.equal(g.doc().mejoras['m-viva'].historial.at(-1).texto, 'sigo');
    r = await mejora(ENV, { accion: 'ver', id: 'm-quizas-archivada' }, B, g.f, T0);
    assert.match(r.error!, /no está en mejoras\.json y no pude leer mejoras-archivo\.json/); assert.doesNotMatch(r.error!, /No existe/);
    r = await mejora(ENV, { accion: 'firmar', id: 'm-quizas-archivada', agente: 'DPO', ok: true }, B, g.f, T0);
    assert.match(r.error!, /no pude leer mejoras-archivo\.json/);
    assert.equal(g.st.putsArchivo, 0);
  }
});

test('(b) el sha cambia entre leer y escribir: 409, espera, relee y no se pierde ninguno de los dos cambios', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-b', titulo: 'B' }, A, g.f, T0);
  // Otra cuenta escribe justo antes de nuestro PUT.
  g.st.antesDePut = () => { const d = JSON.parse(g.st.content!); d.mejoras['m-b'].historial.push({ at: T0.toISOString(), cuenta: ERIC, tipo: 'comentario', texto: 'de la otra cuenta' }); g.st.content = JSON.stringify(d); g.st.sha++; };
  esperas.length = 0;
  const r = await mejora(ENV, { accion: 'comentar', id: 'm-b', texto: 'el mío' }, B, g.f, T0, DORMIR);
  assert.match(r.texto!, /Comentario guardado/);
  assert.deepEqual(g.doc().mejoras['m-b'].historial.map((e: any) => e.texto || ''), ['', 'de la otra cuenta', 'el mío']);
  assert.equal(esperas.length, 1); assert.ok(esperas[0] > 0);
});

test('(c) 7 firmas a la vez: o se guardan todas o cada una que falla da un error claro; ninguna se pierde en silencio', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-7f', titulo: 'Siete' }, A, g.f, T0);
  const agentes = ['Arquitecto', 'Pruebas', 'Revisión', 'DPO', 'Personas', 'Versiones', 'PMO'];
  const rs = await Promise.all(agentes.map((ag, i) => mejora(ENV, { accion: 'firmar', id: 'm-7f', agente: ag, ok: true }, `c${i}@x.com`, g.f, T0, DORMIR)));
  const guardadas = agentes.filter((_, i) => rs[i].texto);
  for (const [i, r] of rs.entries()) if (!r.texto) assert.match(r.error!, /no se guardó nada/i, agentes[i]);
  assert.deepEqual(Object.keys(g.doc().mejoras['m-7f'].firmas).sort(), guardadas.sort());
  assert.equal(guardadas.length, 7, 'con los reintentos actuales deben entrar las 7');
});

test('(c) 409 sin fin: reintentos acotados, esperas crecientes con azar y mensaje de que no se guardó nada', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-x', titulo: 'X' }, A, g.f, T0);
  g.st.siempre409 = true; g.st.puts = 0; esperas.length = 0;
  const r = await mejora(ENV, { accion: 'firmar', id: 'm-x', agente: 'DPO', ok: true }, B, g.f, T0, DORMIR);
  assert.match(r.error!, /no se guardó nada/i);
  assert.ok(g.st.puts >= 5 && g.st.puts <= 10, 'intentos: ' + g.st.puts);
  assert.equal(esperas.length, g.st.puts - 1);
  // Espera n: base 150·2^(n-1) ms con tope de 2 s, por un azar de ×0,75 a ×1,25.
  for (const [i, ms] of esperas.entries()) { const b = Math.min(2000, 150 * 2 ** i); assert.ok(ms >= 0.75 * b && ms <= 1.25 * b, 'esperas: ' + esperas.join(',')); }
  assert.ok(espera(1, 0) < espera(1, 1) && espera(3, 0.5) > espera(2, 0.5) && espera(2, 0.5) > espera(1, 0.5), 'crece y lleva azar');
  assert.deepEqual(g.doc().mejoras['m-x'].firmas, {});
});

test('(e) un 422 (validación o tamaño) se enseña tal cual y no se reintenta', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-v', titulo: 'V' }, A, g.f, T0);
  g.st.error422 = true; g.st.puts = 0; esperas.length = 0;
  const r = await mejora(ENV, { accion: 'comentar', id: 'm-v', texto: 'x' }, B, g.f, T0, DORMIR);
  assert.match(r.error!, /422/); assert.match(r.error!, /Validation Failed/); assert.match(r.error!, /no se guardó nada/i);
  assert.equal(g.st.puts, 1); assert.equal(esperas.length, 0);
});

test('(d) archivo de cerradas: «ver» y «listar» las encuentran sin duplicar; escribir sobre una archivada da error y no toca nada', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-viva', titulo: 'Viva' }, A, g.f, T0);
  await mejora(ENV, { accion: 'pedir', id: 'm-dup', titulo: 'Dup en los dos' }, A, g.f, T0);
  const vieja = { id: 'm-vieja', titulo: 'Vieja archivada', estado: 'hecha', creada: '2026-11-01T10:00:00Z', por: A, candado: null, firmas: { CTO: { ok: true, cuenta: A, at: '2026-11-02T10:00:00Z' } }, historial: [{ at: '2026-11-01T10:00:00Z', cuenta: A, tipo: 'pedido' }] };
  const dup = { ...vieja, id: 'm-dup', titulo: 'Dup en los dos' };
  g.st.archivo = JSON.stringify({ version: 1, archivadas: { 'm-vieja': vieja, 'm-dup': dup }, movidas: [{ id: 'm-vieja', at: '2026-12-25T10:00:00Z', por: 'CTO' }] });
  let r = await mejora(ENV, { accion: 'ver', id: 'm-vieja' }, B, g.f, T0);
  assert.match(r.texto!, /Vieja archivada/); assert.match(r.texto!, /archivada/); assert.match(r.texto!, /CTO ✓/);
  r = await mejora(ENV, { accion: 'listar', estado: 'hecha' }, B, g.f, T0);
  assert.match(r.texto!, /m-vieja/); assert.equal((r.texto!.match(/m-dup/g) || []).length, 0, 'm-dup está abierta en el registro vivo');
  r = await mejora(ENV, { accion: 'listar' }, B, g.f, T0);
  assert.match(r.texto!, /# Mejoras \(3\)/);
  assert.equal((r.texto!.match(/`m-dup`/g) || []).length, 1); assert.equal((r.texto!.match(/`m-vieja`/g) || []).length, 1);
  r = await mejora(ENV, { accion: 'listar', estado: 'abierta' }, B, g.f, T0);
  assert.doesNotMatch(r.texto!, /m-vieja/);
  const puts = g.st.puts;
  for (const a of [{ accion: 'comentar', texto: 'x' }, { accion: 'firmar', agente: 'DPO', ok: true }, { accion: 'tomar' }, { accion: 'etapa', etapa: 'en Real', texto: 'x' }, { accion: 'terminar', texto: 'x' }, { accion: 'soltar' }]) {
    r = await mejora(ENV, { ...a, id: 'm-vieja' }, ERIC, g.f, T0);
    assert.match(r.error!, /archivada: pide una nueva/, a.accion);
  }
  r = await mejora(ENV, { accion: 'pedir', id: 'm-vieja', titulo: 'Otra vez' }, A, g.f, T0);
  assert.match(r.error!, /archivada/);
  assert.equal(g.st.puts, puts); assert.equal(g.st.putsArchivo, 0);
});

test('(d) sin mejoras-archivo.json: se toma vacío y todo sigue igual', async () => {
  const g = gh();
  await mejora(ENV, { accion: 'pedir', id: 'm-s', titulo: 'S' }, A, g.f, T0);
  let r = await mejora(ENV, { accion: 'listar', estado: 'hecha' }, B, g.f, T0);
  assert.match(r.texto!, /No hay mejoras en estado «hecha»/);
  r = await mejora(ENV, { accion: 'ver', id: 'm-nada' }, B, g.f, T0);
  assert.match(r.error!, /No existe la mejora «m-nada»/);
});
