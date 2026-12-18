// Oposición a la telemetría mínima (art. 21 RGPD; firma DPO en kit #79). Script del repo (reglas de empresa §20): nunca un
// «kv key put/delete» tecleado. Lo ejecuta Eric en su Mac, desde carrear-kit/conector, cuando alguien escribe oponiéndose.
// Uso: node scripts/telemetria-oposicion.mjs <correo>            → dice qué haría, sin tocar nada
//      node scripts/telemetria-oposicion.mjs <correo> --aplicar  → escribe «tel:no:<huella>» (sin caducidad) y borra lo anotado
// La marca vale para todos los canales (el KV es uno solo). Vuelta atrás: no la hay a propósito (la persona se opuso).
// El correo solo se usa para calcular la huella; no se guarda ni se imprime.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const huella = (correo) => createHash('sha256').update(String(correo || '').trim().toLowerCase()).digest('hex').slice(0, 24);
export const CANALES = ['real', 'beta'];
export function clavesDe(nombres, h) { return nombres.filter((n) => /^tel:(real|beta|lab):\d{4}-\d{2}-\d{2}:/.test(n) && n.endsWith(':' + h)); }

const wr = (...a) => execFileSync('npx', ['--yes', 'wrangler', 'kv', ...a, '--binding', 'OAUTH_KV', '--remote'], { encoding: 'utf8' });

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const correo = process.argv[2]; const aplicar = process.argv.includes('--aplicar');
  if (!correo || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { console.error('Uso: node scripts/telemetria-oposicion.mjs <correo> [--aplicar]'); process.exit(1); }
  const h = huella(correo);
  let nombres = [];
  try { for (const c of CANALES) nombres = nombres.concat(JSON.parse(wr('key', 'list', '--prefix', `tel:${c}:`)).map((k) => k.name)); }
  catch { console.error('No pude leer el KV (¿sin red o sin sesión de wrangler?): me paro sin escribir nada.'); process.exit(1); }
  const borrar = clavesDe(nombres, h);
  console.log(`Marca de oposición: tel:no:<huella> · claves anotadas de esa persona: ${borrar.length}.`);
  if (!aplicar) { console.log('No cambié nada. Repite con --aplicar para hacerlo.'); process.exit(0); }
  try {
    wr('key', 'put', `tel:no:${h}`, '1');
    for (const k of borrar) wr('key', 'delete', k);
    const queda = wr('key', 'get', `tel:no:${h}`).trim();
    if (queda !== '1') throw new Error('la marca no quedó');
  } catch (e) { console.error('Algo falló a medias: ' + (e?.message || e) + '. Revísalo antes de contestar a la persona.'); process.exit(1); }
  console.log('Hecho y comprobado: ya no se anota y lo anotado se borró. Contesta a la persona (plazo: un mes).');
}
