export interface LabEnv { OAUTH_KV: { get(k: string, t?: any): Promise<any>; put(k: string, v: string): Promise<void> }; GITHUB_TOKEN?: string; FUENTE_REPO?: string; FUENTE_RAMA?: string; }

// Canal lab (Eric, 4-dic-2026): la cuenta de Eric lee el método EN VIVO de GitHub (main), sin versiones.
// «GitHub primero»: lo que se sube a main lo tiene la cuenta de Eric en ~1 min (caché de 60 s).
// Si GitHub no responde, sirve la última copia buena guardada en el KV y lo dice.
type Metodo = Promise<{ texto?: string; origen?: string; error?: string }>;

export async function metodoLab(env: LabEnv, agente: string, f: typeof fetch = fetch): Metodo {
  const fuente = agente === 'marco' ? 'marco-team' : agente;
  return leerFuente(env, `salida/lab/${fuente}.md`, fuente, agente, f);
}

// Agentes de empresa (CTO, Arquitecto, Versiones…): en vivo desde empresa/<skill>/SKILL.md de main, en cualquier canal,
// solo para cuentas del equipo (Eric, 6-dic-2026, p-0331). Nunca van a clientes.
export const EMPRESA = ['cto', 'arquitecto', 'versiones', 'mejoras', 'pruebas', 'revision', 'comercial', 'finanzas', 'pmo', 'personas', 'registro', 'secretario-general', 'dpo', 'soporte', 'reglas'];
export async function metodoEmpresa(env: LabEnv, agente: string, f: typeof fetch = fetch): Metodo {
  const a = String(agente || '').toLowerCase().replace(/^carrear-/, '');
  if (!EMPRESA.includes(a)) return { error: `Agente de empresa desconocido: ${agente}. Usa ${EMPRESA.join(', ')}.` };
  return leerFuente(env, `empresa/carrear-${a}/SKILL.md`, 'empresa-' + a, a, f);
}

async function leerFuente(env: LabEnv, ruta: string, fuente: string, agente: string, f: typeof fetch): Metodo {
  const repo = env.FUENTE_REPO || 'carrear-team/carrear-fuente', rama = env.FUENTE_RAMA || 'main';
  const url = `https://api.github.com/repos/${repo}/contents/${ruta}?ref=${encodeURIComponent(rama)}`;
  const cacheKey = new Request('https://cache.carrear.invalid/lab/' + fuente);
  const cache = (globalThis as any).caches?.default;
  try {
    const hit = cache ? await cache.match(cacheKey) : null;
    if (hit) return { texto: await hit.text(), origen: 'github' };
  } catch {}
  if (env.GITHUB_TOKEN) {
    try {
      const r = await f(url, { headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github.raw', 'User-Agent': 'carrear-conector-lab', 'X-GitHub-Api-Version': '2022-11-28' } });
      if (r.ok) {
        const texto = await r.text();
        if (texto.length > 500) {
          try { if (cache) await cache.put(cacheKey, new Response(texto, { headers: { 'Cache-Control': 'max-age=60' } })); } catch {}
          await env.OAUTH_KV.put('lab:ultimo:' + fuente, JSON.stringify({ at: new Date().toISOString(), texto }));
          return { texto, origen: 'github' };
        }
      }
    } catch {}
  }
  const u = (await env.OAUTH_KV.get('lab:ultimo:' + fuente, 'json')) as any;
  if (u && u.texto) return { texto: u.texto, origen: 'copia del ' + String(u.at).slice(0, 16).replace('T', ' ') + ' UTC (GitHub no respondió)' };
  return { error: env.GITHUB_TOKEN ? `No pude leer el método de ${agente} en GitHub y no hay copia guardada. Inténtalo en un minuto.` : 'Falta el token de GitHub del canal lab (lo pone Eric en Cloudflare).' };
}
