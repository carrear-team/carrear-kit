// Correos automáticos de CarrEar (10-dic-2026, Eric): bienvenida al comprar o al recibir un regalo, aviso 7 días antes del fin
// y aviso el día en que termina el acceso gratis. Salen de hello@carrearworks.com con Bird (POST /v1/email/messages).
// Sin BIRD_API_KEY no se manda nada (el Worker sigue igual). Cada correo se manda una sola vez: marca «mail:<tipo>:<canal>:<huella del correo>[:<fecha>]» (400 días).
// Solo correo transaccional del contrato (RGPD art. 6.1.b): nada de marketing.
import { canalDe, claveLic, MARKETPLACE, PLUGIN, type Lic, type WebEnv } from './web.ts';

type Tipo = 'bienvenida' | 'aviso7' | 'fin';
const hoy = () => new Date().toISOString().slice(0, 10);
const masDias = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
async function huella(email: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase()));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const esc = (v: any) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function fechaLarga(d: string, lang: string) {
  try { return new Date(d + 'T12:00:00Z').toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch { return d; }
}

const T: Record<string, any> = {
  es: {
    bienvenida: { asunto: 'Bienvenido a My CarrEar: así instalas tu equipo', titulo: '¡Bienvenido a tu equipo!' },
    aviso7: { asunto: 'Tu acceso gratis a My CarrEar termina en 7 días' },
    fin: { asunto: 'Tu acceso gratis a My CarrEar termina hoy' },
    acceso: (h: string, regalo: boolean, real: boolean) => regalo ? `Tu acceso gratis está activo hasta el ${h}. Como entraste en la prueba, mantienes 12 meses el precio de hoy (desde 2,90 €/mes) si decides seguir.` : real ? `Tu mes gratis está activo hasta el ${h}; ese día es el primer cobro.` : `Tu mes gratis está activo hasta el ${h}.`,
    intro: 'Te toma unos 10 minutos, en tu computadora, en claude.ai, con la misma cuenta de Google de este correo.',
    pasos: (p: string) => [
      `<b>Añade CarrEar a tu Claude.</b> En la barra izquierda: Plugins › Agregar › Agregar marketplace › Agregar desde un repositorio. Pega <code>${MARKETPLACE}</code>, haz clic en Sincronizar y luego, en «De tus marketplaces», abre «${p}» y haz clic en Agregar.`,
      `<b>Conecta tu acceso.</b> En Plugins, junto a «${p}»: Terminar la configuración › Conectar, entra con Google con este mismo correo y haz clic en Permitir.`,
      '<b>Crea tu proyecto.</b> Proyectos › Nuevo proyecto, llámalo «Digital Brain» y abre un chat dentro.',
      '<b>Escribe «Instala CarrEar».</b> Tu instalador hace el resto.',
    ],
    boton: 'Ver los pasos con imágenes',
    aviso7txt: (h: string, regalo: boolean) => regalo
      ? `Tu acceso gratis a My CarrEar termina el ${h}. Para seguir con tu equipo, suscríbete con este mismo Gmail; como entraste en la prueba, mantienes 12 meses el precio de hoy (desde 2,90 €/mes). Tus datos se quedan donde están, en tu Drive y tu Claude.`
      : `Tu mes gratis termina el ${h}; ese día se hace el primer cobro de tu suscripción. Si quieres cambiar de plan o cancelar, puedes hacerlo antes en Mi cuenta.`,
    fintxt: 'Tu acceso gratis a My CarrEar termina hoy. Para seguir con tu equipo, suscríbete con este mismo Gmail; como entraste en la prueba, mantienes 12 meses el precio de hoy (desde 2,90 €/mes). Tus datos no se pierden.',
    seguir: 'Seguir con My CarrEar', cuenta: 'Mi cuenta',
    pie: 'Este correo te llega porque tienes acceso a My CarrEar. ¿Dudas? Responde a este correo.',
  },
  fr: {
    bienvenida: { asunto: 'Bienvenue sur My CarrEar : installez votre équipe', titulo: 'Bienvenue dans votre équipe !' },
    aviso7: { asunto: 'Votre accès gratuit à My CarrEar se termine dans 7 jours' },
    fin: { asunto: 'Votre accès gratuit à My CarrEar se termine aujourd’hui' },
    acceso: (h: string, regalo: boolean, real: boolean) => regalo ? `Votre accès gratuit est actif jusqu’au ${h}. Comme vous avez participé à l’essai, vous gardez pendant 12 mois le prix d’aujourd’hui (à partir de 2,90 €/mois) si vous continuez.` : real ? `Votre mois gratuit est actif jusqu’au ${h} ; ce jour-là a lieu le premier prélèvement.` : `Votre mois gratuit est actif jusqu’au ${h}.`,
    intro: 'Comptez environ 10 minutes, sur votre ordinateur, sur claude.ai, avec le même compte Google que cet e-mail.',
    pasos: (p: string) => [
      `<b>Ajoutez CarrEar à Claude.</b> Dans la barre de gauche : Plug-ins › Ajouter › Ajouter une marketplace › Depuis un dépôt. Collez <code>${MARKETPLACE}</code>, cliquez sur Synchroniser puis, dans vos marketplaces, ouvrez « ${p} » et cliquez sur Ajouter.`,
      `<b>Connectez votre accès.</b> Dans Plug-ins, à côté de « ${p} » : Terminer la configuration › Connecter, connectez-vous avec Google avec ce même e-mail et cliquez sur Autoriser.`,
      '<b>Créez votre projet.</b> Projets › Nouveau projet, nommez-le « Digital Brain » et ouvrez une conversation dedans.',
      '<b>Écrivez « Instala CarrEar ».</b> Votre installateur fait le reste.',
    ],
    boton: 'Voir les étapes en images',
    aviso7txt: (h: string, regalo: boolean) => regalo
      ? `Votre accès gratuit à My CarrEar se termine le ${h}. Pour garder votre équipe, abonnez-vous avec ce même Gmail ; comme vous avez participé à l’essai, vous gardez pendant 12 mois le prix d’aujourd’hui (à partir de 2,90 €/mois). Vos données restent dans votre Drive et votre Claude.`
      : `Votre mois gratuit se termine le ${h} ; ce jour-là a lieu le premier prélèvement. Pour changer d’offre ou résilier, rendez-vous avant dans Mon compte.`,
    fintxt: 'Votre accès gratuit à My CarrEar se termine aujourd’hui. Pour garder votre équipe, abonnez-vous avec ce même Gmail ; comme vous avez participé à l’essai, vous gardez pendant 12 mois le prix d’aujourd’hui (à partir de 2,90 €/mois). Vos données ne sont pas perdues.',
    seguir: 'Continuer avec My CarrEar', cuenta: 'Mon compte',
    pie: 'Vous recevez cet e-mail car vous avez un accès à My CarrEar. Une question ? Répondez à cet e-mail.',
  },
  en: {
    bienvenida: { asunto: 'Welcome to My CarrEar: set up your team', titulo: 'Welcome to your team!' },
    aviso7: { asunto: 'Your free access to My CarrEar ends in 7 days' },
    fin: { asunto: 'Your free access to My CarrEar ends today' },
    acceso: (h: string, regalo: boolean, real: boolean) => regalo ? `Your free access is active until ${h}. As an early tester, you keep today’s price (from €2.90/month) for 12 months if you continue.` : real ? `Your free month is active until ${h}; your first payment is on that day.` : `Your free month is active until ${h}.`,
    intro: 'It takes about 10 minutes, on your computer, at claude.ai, with the same Google account as this email.',
    pasos: (p: string) => [
      `<b>Add CarrEar to Claude.</b> In the left bar: Plugins › Add › Add marketplace › Add from a repository. Paste <code>${MARKETPLACE}</code>, click Sync, then under your marketplaces open “${p}” and click Add.`,
      `<b>Connect your access.</b> In Plugins, next to “${p}”: Finish setup › Connect, sign in with Google using this same email and click Allow.`,
      '<b>Create your project.</b> Projects › New project, name it “Digital Brain” and open a chat inside it.',
      '<b>Type “Instala CarrEar”.</b> Your installer does the rest.',
    ],
    boton: 'See the steps with pictures',
    aviso7txt: (h: string, regalo: boolean) => regalo
      ? `Your free access to My CarrEar ends on ${h}. To keep your team, subscribe with this same Gmail; as an early tester you keep today’s price (from €2.90/month) for 12 months. Your data stays where it is, in your Drive and your Claude.`
      : `Your free month ends on ${h}; your first payment is on that day. To change plan or cancel, go to My account before then.`,
    fintxt: 'Your free access to My CarrEar ends today. To keep your team, subscribe with this same Gmail; as an early tester you keep today’s price (from €2.90/month) for 12 months. Your data is not lost.',
    seguir: 'Continue with My CarrEar', cuenta: 'My account',
    pie: 'You get this email because you have access to My CarrEar. Questions? Just reply.',
  },
};

function marco(cuerpo: string, pie: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f4ef;font-family:Helvetica,Arial,sans-serif;color:#1d1d1b">
<div style="max-width:560px;margin:0 auto;padding:28px 22px;background:#fff">
<p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#7a756c;margin:0 0 18px">My CarrEar</p>
${cuerpo}
<p style="font-size:12px;color:#7a756c;margin-top:28px;border-top:1px solid #eee;padding-top:14px">${esc(pie)}</p>
</div></body></html>`;
}
const boton = (href: string, txt: string) => `<p style="margin:22px 0"><a href="${href}" style="background:#1d1d1b;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block">${esc(txt)}</a></p>`;

export function armarCorreo(tipo: Tipo, l: Lic, base: string) {
  const lang = ['es', 'fr', 'en'].includes(String(l.lang)) ? String(l.lang) : 'es';
  const t = T[lang];
  const regalo = l.origen === 'regalo';
  const h = fechaLarga(l.hasta, lang);
  const plugin = /\/\/beta\./.test(base) ? 'carrear-beta' : PLUGIN;
  if (tipo === 'bienvenida') {
    const pasos = t.pasos(plugin).map((x: string) => `<li style="margin:0 0 12px">${x}</li>`).join('');
    const html = marco(`<h1 style="font-size:22px;margin:0 0 10px">${esc(t.bienvenida.titulo)}</h1>
<p>${esc(t.acceso(h, regalo, l.modo === 'real'))}</p><p style="color:#555">${esc(t.intro)}</p>
<ol style="padding-left:20px">${pasos}</ol>${boton(base + '/#gracias&lang=' + lang, t.boton)}`, t.pie);
    return { asunto: t.bienvenida.asunto, html };
  }
  const txt = tipo === 'aviso7' ? t.aviso7txt(h, regalo) : t.fintxt;
  const destino = regalo || tipo === 'fin' ? base + '/#c7' : base + '/cuenta';
  const html = marco(`<p>${esc(txt)}</p>${boton(destino, regalo || tipo === 'fin' ? t.seguir : t.cuenta)}`, t.pie);
  return { asunto: t[tipo].asunto, html };
}

async function enviar(env: WebEnv, para: string, asunto: string, html: string, idem: string) {
  const key = String(env.BIRD_API_KEY || '');
  if (!key) return { ok: false, motivo: 'sin BIRD_API_KEY' };
  const region = /^b[km]_(eu1|us1)_/.exec(key)?.[1] || 'eu1';
  const from = env.MAIL_FROM || 'My CarrEar <hello@carrearworks.com>';
  const r = await fetch(`https://${region}.platform.bird.com/v1/email/messages`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': idem.slice(0, 200) },
    body: JSON.stringify({ from, to: [para], reply_to: ['hello@carrearworks.com'], subject: asunto, html, category: 'transactional', track_opens: false, track_clicks: false, tags: [{ name: 'tipo', value: idem.split('/')[0] }] }),
  });
  return { ok: r.ok, motivo: r.ok ? '' : 'Bird ' + r.status };
}

// Manda un correo una sola vez por persona (y por fecha de fin en los avisos). Nunca lanza: un fallo de correo no rompe la compra.
export async function correoUnaVez(env: WebEnv, tipo: Tipo, email: string, l: Lic, base: string) {
  try {
    if (canalDe(env) === 'lab' || !l || !email) return { ok: false, motivo: 'no aplica' };
    const marca = `mail:${tipo}:${canalDe(env)}:${await huella(email)}` + (tipo === 'bienvenida' ? '' : ':' + l.hasta); // huella, no el correo en claro (DPO)
    if (await env.OAUTH_KV.get(marca)) return { ok: false, motivo: 'ya enviado' };
    const { asunto, html } = armarCorreo(tipo, l, base);
    const r = await enviar(env, email, asunto, html, `${tipo}/${marca}`);
    if (r.ok) await env.OAUTH_KV.put(marca, new Date().toISOString(), { expirationTtl: 400 * 86400 });
    return r;
  } catch (e: any) { return { ok: false, motivo: String(e?.message || e) }; }
}

// Corrida diaria (cron del Worker): recorre las licencias de SU canal y manda bienvenida (regalos dados a mano),
// el aviso 7 días antes del fin y el aviso del día del fin. Solo licencias de prueba gratis: regalo o suscripción en periodo de prueba.
export async function correosDelDia(env: WebEnv, base: string, ahora = hoy()) {
  const c = canalDe(env);
  if (c === 'lab') return { revisadas: 0, enviados: 0 };
  const prefijo = c === 'real' ? 'lic:' : `lic:${c}:`;
  let cursor: string | undefined; let revisadas = 0, enviados = 0;
  do {
    const pag: any = await (env.OAUTH_KV as any).list({ prefix: prefijo, cursor });
    for (const k of pag.keys) {
      const email = k.name.slice(prefijo.length);
      if (!email || email.includes(':')) continue; // en Real, las claves «lic:beta:…» son de otro canal
      const l = (await env.OAUTH_KV.get(k.name, 'json')) as Lic | null;
      if (!l || !l.hasta) continue;
      revisadas++;
      // Aviso de suscripción solo si habrá cobro de verdad (modo real); las de prueba (4242) no cobran nada.
      const gratis = l.origen === 'regalo' || (l.stripeStatus === 'trialing' && l.modo === 'real');
      if (l.estado === 'activa' && l.origen === 'regalo' && l.hasta >= ahora) {
        const r = await correoUnaVez(env, 'bienvenida', email, l, base); if (r.ok) enviados++;
      }
      if (!gratis) continue;
      if (l.hasta === masDias(ahora, 7)) { const r = await correoUnaVez(env, 'aviso7', email, l, base); if (r.ok) enviados++; }
      if (l.origen === 'regalo' && l.hasta === ahora) { const r = await correoUnaVez(env, 'fin', email, l, base); if (r.ok) enviados++; }
    }
    cursor = pag.list_complete ? undefined : pag.cursor;
  } while (cursor);
  return { revisadas, enviados };
}

export { claveLic };
