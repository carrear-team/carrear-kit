// Coherencia del repo: que las piezas que se nombran entre sí existan y digan lo mismo. Corre con `npm test`, sin red ni dependencias.
// Cada comprobación es una función que devuelve la lista de fallos. La última prueba estropea un archivo a propósito
// y exige que la comprobación salte: una prueba que nunca falla no protege nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const RAIZ = new URL('../../', import.meta.url).pathname;
const VERSIONADOS = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ, encoding: 'utf8' }).split('\n').filter(Boolean);
export type Repo = { archivos: string[]; leer: (p: string) => string };
const repo = (cambios: Record<string, string | null> = {}): Repo => ({
  archivos: [...new Set([...VERSIONADOS, ...Object.keys(cambios)])].filter((p) => cambios[p] !== null),
  leer: (p) => (typeof cambios[p] === 'string' ? (cambios[p] as string) : readFileSync(RAIZ + p, 'utf8')),
});

const MERCADO = '.claude-plugin/marketplace.json', IDX = 'conector/src/index.ts';
// Dirección que le toca al conector de cada plugin. Un plugin nuevo tiene que apuntarse aquí.
const CONECTOR: Record<string, string> = { 'carrear': 'https://mycarrear.com/mcp', 'carrear-beta': 'https://beta.mycarrear.com/mcp' };
const NOMBRES_CONECTOR = ['carrear', 'Google', 'Gmail'];

function json(r: Repo, p: string, f: string[]): any { try { return JSON.parse(r.leer(p)); } catch (e: any) { f.push(`${p}: JSON no válido (${e.message})`); return null; } }
const herramientas = (r: Repo) => [...r.leer(IDX).matchAll(/^  \{ name: '([a-z_]+)'/gm)].map((m) => m[1]);

export function jsonValidos(r: Repo) { const f: string[] = []; for (const p of r.archivos) if (p.endsWith('.json')) json(r, p, f); return f; }

export function plugins(r: Repo) {
  const f: string[] = [], m = json(r, MERCADO, f);
  for (const x of m?.plugins || []) {
    const dir = path.posix.normalize(x.source), pj = `${dir}/.claude-plugin/plugin.json`, mc = `${dir}/.mcp.json`;
    if (!r.archivos.includes(pj) || !r.archivos.includes(mc)) { f.push(`${MERCADO}: «${x.name}» apunta a ${dir}, donde faltan plugin.json o .mcp.json`); continue; }
    const p = json(r, pj, f), c = json(r, mc, f);
    if (p && p.name !== x.name) f.push(`${pj}: se llama «${p.name}» y el catálogo dice «${x.name}»`);
    if (p && p.version !== x.version) f.push(`${pj}: versión ${p.version} y el catálogo dice ${x.version}`);
    const s = Object.entries(c?.mcpServers || {}) as [string, any][];
    if (c && (s.length !== 1 || s[0][0] !== 'carrear')) f.push(`${mc}: tiene que declarar un solo conector, «carrear» (el nombre que busca la página)`);
    if (c && s[0]?.[1]?.url !== CONECTOR[x.name]) f.push(`${mc}: apunta a ${s[0]?.[1]?.url} y «${x.name}» usa ${CONECTOR[x.name] || '(sin dirección en esta prueba)'}`);
  }
  for (const p of r.archivos) { const d = p.match(/^plugins\/[^/]+(?=\/\.claude-plugin\/plugin\.json$)/)?.[0]; if (d && !(m?.plugins || []).some((x: any) => path.posix.normalize(x.source) === d)) f.push(`${d}: no está en ${MERCADO}`); }
  return f;
}

export function skills(r: Repo) {
  const f: string[] = [], tools = herramientas(r);
  if (tools.length < 5) f.push(`${IDX}: no encuentro la lista de herramientas (TOOLS)`);
  for (const p of r.archivos.filter((x) => /^plugins\/[^/]+\/skills\/[^/]+\/SKILL\.md$/.test(x))) {
    const t = r.leer(p), dir = path.posix.dirname(p), nombre = path.posix.basename(dir), plugin = JSON.parse(r.leer(p.split('/').slice(0, 2).join('/') + '/.claude-plugin/plugin.json')).name;
    const cab = t.match(/^---\n([\s\S]*?)\n---\n/)?.[1] || '';
    if (cab.match(/^name: *"?([\w-]+)/m)?.[1] !== nombre) f.push(`${p}: el «name» no coincide con su carpeta`);
    if (!/^description: *\S/m.test(cab)) f.push(`${p}: falta «description»; Claude no sabría cuándo usarla`);
    for (const [, h] of t.matchAll(/herramienta `([a-z_]+)`/g)) if (!tools.includes(h)) f.push(`${p}: pide la herramienta «${h}», que el conector no tiene`);
    for (const [, c] of t.matchAll(/conector (?:\*\*|«|`)([^*»`]+)/g)) if (!NOMBRES_CONECTOR.some((n) => n.toLowerCase() === c.trim().toLowerCase())) f.push(`${p}: nombra el conector «${c}», que no existe`);
    for (const [, c] of t.matchAll(/Plugins › «?([a-z-]+)»? › Conectores/g)) if (c !== plugin) f.push(`${p}: manda a «${c}» y está en el plugin «${plugin}»`);
    for (const [, a] of t.matchAll(/`([\w-]+\.(?:html|txt|csv))`/g)) if (!r.archivos.includes(`${dir}/${a}`)) f.push(`${p}: usa ${a}, que no está en su carpeta`);
  }
  for (const p of r.archivos.filter((x) => /^(plugins|pagina)\/.*\.html$/.test(x)))
    for (const [, c, h] of r.leer(p).matchAll(/callTool\('([^']+)', *'([^']+)'/g)) if (c === 'carrear' && !tools.includes(h)) f.push(`${p}: llama a «${h}», que el conector no tiene`);
  return f;
}

export function web(r: Repo) {
  const f: string[] = [], PUB = 'conector/public/', hay = (x: string) => r.archivos.includes(PUB + x) || r.archivos.includes(PUB + x.replace(/\/?$/, '/index.html').replace(/^\//, ''));
  for (const p of r.archivos.filter((x) => x.startsWith(PUB) && x.endsWith('.html'))) {
    const t = r.leer(p).replace(/\\"/g, '"'), base = path.posix.dirname(p.slice(PUB.length)).replace(/^\.$/, '');
    for (const [, u] of t.matchAll(/(?:(?:href|src|poster)=["']|url\(["']?)([^"' >)]+)/g)) {
      if (/^(https?:|mailto:|data:|blob:|#|\/?$)/.test(u) || u.includes('${')) continue;
      const x = path.posix.normalize(u.startsWith('/') ? u.slice(1) : path.posix.join(base, u)).split(/[?#]/)[0];
      if (!hay(x)) f.push(`${p}: enlaza a ${u}, que no existe`);
    }
    // Rutas sueltas en el código («img/x.jpg») y con hueco («video/install-${L}.mp4»): tiene que haber algún archivo que encaje.
    for (const [, u] of t.matchAll(/["'`]((?:img|video|js|fonts)\/[^"'`\s]+\.\w+)["'`]/g)) {
      const rx = new RegExp('^' + PUB + u.split(/\$\{[^}]+\}/).map((s) => s.replace(/[.*+?^()|[\]\\/]/g, '\\$&')).join('[\\w-]+') + '$');
      if (!r.archivos.some((a) => rx.test(a))) f.push(`${p}: usa ${u} y no hay ningún archivo que encaje`);
    }
    if (p !== PUB + 'index.html') for (const [, id] of t.matchAll(/href="#([\w-]+)"/g)) if (!t.includes(`id="${id}"`)) f.push(`${p}: el índice va a #${id}, que no existe`);
  }
  for (const l of ['es', 'en', 'fr']) for (const a of [`video/install-${l}.mp4`, `video/install-${l}-poster.jpg`, `video/subs/hook.${l}.vtt`, `video/subs/meet-your-team.${l}.vtt`]) if (!hay(a)) f.push(`falta ${PUB}${a}`);
  return f;
}

export function documentacion(r: Repo) {
  const f: string[] = [];
  for (const p of r.archivos.filter((x) => x === 'README.md' || /^docs\/.*\.md$/.test(x)))
    for (const [, u] of r.leer(p).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(u)) continue;
      const x = path.posix.normalize(path.posix.join(path.posix.dirname(p), u.split('#')[0])).replace(/\/$/, '');
      if (!r.archivos.some((a) => a === x || a.startsWith(x + '/'))) f.push(`${p}: enlaza a ${u}, que no existe`);
    }
  const H = 'docs/herramientas-del-conector.md', A = 'docs/arquitectura.md';
  const doc = [...r.leer(H).matchAll(/^## `([a-z_]+)`/gm)].map((m) => m[1]), tools = herramientas(r);
  for (const t of tools) if (!doc.includes(t)) f.push(`${H}: falta la herramienta «${t}»`);
  for (const t of doc) if (!tools.includes(t)) f.push(`${H}: explica «${t}», que ya no existe`);
  const src = r.archivos.filter((x) => /^conector\/src\/.*\.ts$/.test(x)).map((p) => r.leer(p).replace(/^\s*\/\/.*$/gm, '')).join('\n'), arq = r.leer(A);
  const tipos = new Set([...src.matchAll(/(?:get|put|delete)\((?:\w+\(\w+, *)?['`]([a-z]+):/g), ...src.matchAll(/(?:return|=|\?|:|, ) *['`]([a-z]+):(?=['`$]|bienvenida|cache|portal|ultimo)/g)].map((m) => m[1]));
  for (const k of tipos) if (!arq.includes('`' + k + ':')) f.push(`${A}: falta la clave del KV «${k}:»`);
  for (const p of [IDX, 'conector/src/web.ts']) for (const [, v] of r.leer(p).matchAll(/^  ([A-Z][A-Z_]{3,})\??:/gm)) if (!['OAUTH_KV', 'OAUTH_PROVIDER'].includes(v) && !arq.includes('`' + v + '`')) f.push(`${A}: falta la variable ${v}`);
  return f;
}

export function copias(r: Repo) {
  const f: string[] = [], o = 'pagina/carrear-piloto.html';
  for (const p of r.archivos) if (p !== o && p.endsWith('/carrear-piloto.html') && r.leer(p) !== r.leer(o)) f.push(`${p}: no es igual a ${o}`);
  const c = r.archivos.filter((p) => /^plugins\/.*\/carrear\.html$/.test(p)); // el cascarón de los dos plugins es el mismo
  for (const p of c.slice(1)) if (r.leer(p) !== r.leer(c[0])) f.push(`${p}: no es igual a ${c[0]}`);
  return f;
}

const TODAS = { jsonValidos, plugins, skills, web, documentacion, copias };
for (const [n, fn] of Object.entries(TODAS)) test(`coherencia · ${n}`, () => assert.deepEqual(fn(repo()), []));

test('coherencia: cada comprobación salta cuando se estropea lo que vigila', () => {
  const S = 'plugins/carrear-beta/skills/carrear-nina/SKILL.md', B = 'plugins/carrear-beta', W = 'conector/public/index.html';
  const con = (p: string, a: string | RegExp, b: string) => { const t = repo().leer(p), n = t.replace(a, b); assert.notEqual(n, t, `el sabotaje de ${p} no cambia nada`); return { [p]: n }; };
  const casos: [keyof typeof TODAS, Record<string, string | null>, RegExp][] = [
    ['jsonValidos', { 'conector/tsconfig.json': '{"a":}' }, /JSON no válido/],
    ['plugins', con(`${B}/.claude-plugin/plugin.json`, /"version": "[^"]+"/, '"version": "9.9.9"'), /versión 9\.9\.9/],
    ['plugins', con(`${B}/.mcp.json`, 'beta.mycarrear.com', 'mycarrear.com'), /apunta a/],
    ['plugins', con(`${B}/.mcp.json`, '"carrear"', '"otro"'), /un solo conector/],
    ['plugins', { [`${B}/.mcp.json`]: null }, /faltan plugin\.json/],
    ['plugins', { 'plugins/nuevo/.claude-plugin/plugin.json': '{}' }, /no está en/],
    ['skills', con(S, 'conector **CarrEar**', 'conector **CarrEar Lab**'), /conector «CarrEar Lab», que no existe/],
    ['skills', con(S, 'herramienta `licencia`', 'herramienta `permiso`'), /herramienta «permiso»/],
    ['skills', con(S, 'Plugins › carrear-beta', 'Plugins › carrear'), /manda a «carrear»/],
    ['skills', con(S, 'name: carrear-nina', 'name: nina'), /no coincide con su carpeta/],
    ['skills', { [`${B}/skills/carrear-instalar/carrear.html`]: null }, /usa carrear\.html/],
    ['skills', con('pagina/carrear-works.html', "callTool('carrear', 'licencia'", "callTool('carrear', 'permiso'"), /llama a «permiso»/],
    ['web', con(W, 'src="img/team.jpg', 'src="img/equipo.jpg'), /img\/equipo\.jpg/],
    ['web', { 'conector/public/video/install-fr.mp4': null }, /install-fr\.mp4/],
    ['web', con('conector/public/privacidad/index.html', 'href="#derechos"', 'href="#nada"'), /#nada/],
    ['documentacion', con('README.md', 'docs/arquitectura.md', 'docs/otra.md'), /docs\/otra\.md/],
    ['documentacion', con('docs/herramientas-del-conector.md', '## `cambios`', '## `cambio`'), /falta la herramienta «cambios»/],
    ['documentacion', con('docs/arquitectura.md', /`webst:/g, '`web:'), /clave del KV «webst:»/],
    ['documentacion', con('docs/arquitectura.md', /`BIRD_API_KEY`/g, 'clave'), /variable BIRD_API_KEY/],
    ['copias', con(`${B}/skills/carrear-instalar/carrear-piloto.html`, '<title>', '<title>x'), /no es igual/],
  ];
  for (const [n, cambios, rx] of casos) assert.match(TODAS[n](repo(cambios)).join('\n'), rx, `${n} no salta con ${Object.keys(cambios)[0]}`);
});
