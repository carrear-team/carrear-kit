#!/usr/bin/env python3
"""Antiduplicados (Eric, 21-dic-2026, m-20261221-antiduplicados-antes-de-cada-pr-regla-co).

Al abrir o actualizar una PR, mira las otras PR abiertas del mismo repo y deja UN comentario en la PR si:
- tocan los mismos archivos de verdad (sin contar los que casi todas tocan o se regeneran), o
- citan la misma mejora (m-AAAAMMDD-…) o ficha (p-NNNN).
Avisa, nunca bloquea: sale siempre con 0. Si ya no hay solape, deja el comentario en «sin solapes».
La regla (reglas de empresa §22) pide además mirarlo ANTES de abrirla (registro «mejora», PR abiertas, issue «Tablero»); con la PR ya abierta, `duplicados.py --pr N --solo-ver` lo enseña sin comentar.

  duplicados.py                     # en Actions: GITHUB_REPOSITORY, GITHUB_EVENT_PATH, GITHUB_TOKEN
  duplicados.py --pr 123 --repo carrear-team/carrear-fuente --solo-ver
Solo Python estándar. Sin datos de personas: números, títulos, archivos e ids.
"""
import argparse, json, os, re, sys, urllib.error, urllib.request

API = 'https://api.github.com'
MARCA = '<!-- duplicados -->'
# Archivos que casi todas las PR tocan o que se vuelven a generar: chocan, pero no dicen que dos personas hagan lo mismo.
COMUNES = re.compile(r'^(salida/|VERSIONES\.md$|generador/regresion_check\.py$|versiones/v[\d.]+/cambios-[a-z]+\.csv$|'
                     r'conector/test/regresion\.test\.ts$|conector/package(-lock)?\.json$|pagina/indice\.json$|pagina-works/indice\.json$|'
                     r'pagina/piezas/107-js-cr-b1\.js$|pagina-works/piezas/001-js-cr-works\.js$)')
IDS = re.compile(r'(?<![\w-])(m-\d{8}-[a-z0-9-]+|p-\d{4})(?![\w-])', re.I)


def llamar(ruta, token, metodo='GET', datos=None):
    req = urllib.request.Request(API + ruta, method=metodo, data=json.dumps(datos).encode() if datos is not None else None,
                                 headers={'Authorization': f'Bearer {token}', 'Accept': 'application/vnd.github+json',
                                          'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'carrear-duplicados'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b'null')


def paginas(ruta, token):
    out, n = [], 1
    while True:
        xs = llamar(f'{ruta}{"&" if "?" in ruta else "?"}per_page=100&page={n}', token)
        out += xs
        if len(xs) < 100:
            return out
        n += 1


def ids_de(pr):
    return {x.lower() for x in IDS.findall(' '.join([pr.get('title') or '', pr.get('body') or '', pr['head']['ref']]))}


def solapes(pr, otras, archivos_de):
    """[(otra, archivos en común, ids en común)] de las otras PR abiertas que se pisan con esta."""
    mios = {a for a in archivos_de(pr['number']) if not COMUNES.match(a)}
    mis_ids, out = ids_de(pr), []
    for o in otras:
        if o['number'] == pr['number']:
            continue
        comunes = sorted(mios & {a for a in archivos_de(o['number']) if not COMUNES.match(a)})
        ids = sorted(mis_ids & ids_de(o))
        if comunes or ids:
            out.append((o, comunes, ids))
    return out


def texto(pr, xs):
    if not xs:
        return (f'{MARCA}\n**Antiduplicados**: ya no hay otra PR abierta que toque los mismos archivos ni la misma mejora. '
                'Nada que coordinar.')
    l = [MARCA, '**Antiduplicados** (aviso, no bloquea): otras PR abiertas se pisan con esta. Antes de seguir, '
         'mira si es el mismo trabajo o hablad en la PR más antigua (reglas de empresa §22).', '']
    for o, fs, ids in xs:
        que = []
        if ids:
            que.append('misma mejora ' + ', '.join(f'`{i}`' for i in ids))
        if fs:
            que.append('mismos archivos ' + ', '.join(f'`{a}`' for a in fs[:5]) + (f' y {len(fs) - 5} más' if len(fs) > 5 else ''))
        l.append(f'- #{o["number"]} «{o["title"]}» ({o["head"]["ref"]}): ' + '; '.join(que))
    l += ['', '_Sin contar los archivos que casi todas las PR tocan o se regeneran (salida/, VERSIONES.md, la puerta de no regresión, '
          'versiones y números de la página)._']
    return '\n'.join(l)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pr', type=int)
    ap.add_argument('--repo', default=os.environ.get('GITHUB_REPOSITORY', 'carrear-team/carrear-fuente'))
    ap.add_argument('--solo-ver', action='store_true', help='escribe el aviso por pantalla, no comenta')
    a = ap.parse_args()
    token = os.environ.get('GITHUB_TOKEN') or os.environ.get('GH_TOKEN')
    if not token:
        print('duplicados: sin GITHUB_TOKEN, nada que hacer'); return 0
    try:
        if a.pr:
            pr = llamar(f'/repos/{a.repo}/pulls/{a.pr}', token)
        else:
            pr = json.load(open(os.environ['GITHUB_EVENT_PATH']))['pull_request']
        if pr.get('state') != 'open':
            return 0
        otras = [o for o in paginas(f'/repos/{a.repo}/pulls?state=open', token) if o['base']['ref'] == pr['base']['ref']]
        cache = {}
        def archivos_de(n):
            if n not in cache:
                cache[n] = [f['filename'] for f in paginas(f'/repos/{a.repo}/pulls/{n}/files', token)]
            return cache[n]
        xs = solapes(pr, otras, archivos_de)
        cuerpo = texto(pr, xs)
        if a.solo_ver:
            print(cuerpo); return 0
        previos = [c for c in paginas(f'/repos/{a.repo}/issues/{pr["number"]}/comments', token) if MARCA in (c.get('body') or '') and (c.get('user') or {}).get('login') == 'github-actions[bot]']
        if previos:
            if previos[-1]['body'] != cuerpo:
                llamar(f'/repos/{a.repo}/issues/comments/{previos[-1]["id"]}', token, 'PATCH', {'body': cuerpo})
        elif xs:
            llamar(f'/repos/{a.repo}/issues/{pr["number"]}/comments', token, 'POST', {'body': cuerpo})
        print(f'duplicados: PR #{pr["number"]}, {len(xs)} solape(s)')
    except (urllib.error.URLError, KeyError, ValueError) as e:
        print(f'duplicados: no pude mirarlo ({e}); no bloquea')
    return 0


if __name__ == '__main__':
    sys.exit(main())
