// Candado de despliegue por rama (Eric, 17-dic-2026; m-20261217-candado-despliegue-y-recarga-reglas).
// Nace del incidente del 16-dic: el conector de Beta se publicó desde `main` con `wrangler deploy`.
// Wrangler ejecuta este script antes de cada `wrangler deploy` (y de `versions upload` y `dev`) por el [build] de
// wrangler.toml: si Beta no sale de la rama `beta` o Real de la rama `real`, el despliegue se para aquí.
// Uso: node scripts/rama.mjs <real|beta|lab>
import { execFileSync } from 'node:child_process';

export const RAMA_DE = { real: 'real', beta: 'beta' }; // lab: cualquier rama (siempre lo último de main)

// Decide sin tocar nada: { ok, motivo }. ci = Workers Builds (WORKERS_CI_BRANCH presente).
export function decidir({ canal, rama, ci, head, origen, limpio }) {
  const esperada = RAMA_DE[canal];
  if (!['real', 'beta', 'lab'].includes(canal)) return { ok: false, motivo: `Canal desconocido «${canal}».` };
  if (!esperada) return { ok: true, motivo: 'Lab: sin candado de rama.' };
  if (!rama) return { ok: false, motivo: `No sé en qué rama estás. ${canal} solo se publica desde la rama «${esperada}».` };
  if (rama !== esperada)
    return { ok: false, motivo: `Estás en la rama «${rama}». ${canal === 'real' ? 'Real' : 'Beta'} solo se publica desde la rama «${esperada}» (regla del 17-dic). ` +
      `Para publicar, fusiona la PR en «${esperada}»: Cloudflare lo despliega solo. Para probar en local usa: npx wrangler dev --env lab` };
  if (ci) return { ok: true, motivo: `Workers Builds en la rama «${rama}».` };
  if (!limpio) return { ok: false, motivo: `Tienes cambios sin guardar en src, public o package.json. Real y Beta se publican solo con lo que está en GitHub (git status).` };
  if (!origen) return { ok: false, motivo: `No encuentro origin/${esperada}. Ejecuta: git fetch origin ${esperada}` };
  if (head !== origen) return { ok: false, motivo: `Tu rama «${rama}» no es igual a la de GitHub. Ejecuta: git pull` };
  return { ok: true, motivo: `Rama «${rama}» al día con GitHub (${String(head).slice(0, 7)}).` };
}

const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const canal = String(process.argv[2] || '').toLowerCase();
  const ciRama = process.env.WORKERS_CI_BRANCH || '';
  const esperada = RAMA_DE[canal];
  if (esperada && !ciRama) git('fetch', '--quiet', 'origin', esperada); // si no hay red, se compara con lo último bajado
  const r = decidir({
    canal,
    rama: ciRama || git('rev-parse', '--abbrev-ref', 'HEAD'),
    ci: !!ciRama,
    head: git('rev-parse', 'HEAD'),
    origen: esperada ? git('rev-parse', `origin/${esperada}`) : '',
    // wrangler.toml queda fuera: la copia del Mac lleva variables de Lab que no van al repo público (ver wrangler.toml).
    limpio: git('status', '--porcelain', '--', 'src', 'public', 'package.json', 'package-lock.json') === '',
  });
  console.log((r.ok ? '✓ Candado de rama: ' : '✗ DESPLIEGUE PARADO. ') + r.motivo);
  process.exit(r.ok ? 0 : 1);
}
