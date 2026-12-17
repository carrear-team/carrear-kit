#!/usr/bin/env python3
"""Comprueba que un PR explica lo que hace: qué, por qué, con qué se probó, qué no se probó y cómo se deshace.

  python3 .github/scripts/pr_documentada.py --cuerpo descripcion.md [--archivos lista.txt] [--borrador]
  En GitHub lee GITHUB_REPOSITORY, PR_NUMERO y GH_TOKEN, y la descripción al día (no la del momento del evento).

Borrador: avisa. Listo para revisar: falla si falta algo. Acepta títulos «## Qué cambia» y «**Qué cambia**».
Nunca ejecuta código del PR: solo lee texto. Guía: docs/como-documentar.md (carrear-fuente). Solo Python estándar.
"""
import argparse, json, os, re, sys, unicodedata, urllib.request
from pathlib import Path

APARTADOS = [
    ('Qué cambia', r'^(lo )?que (se )?(cambia|hace|corrige|anade|trae|es)\b|^cambios?\b|^resumen\b|^detalle'),
    ('Por qué', r'^(y )?por que\b|\by por que\b|^para que\b|^motivo|^contexto|^problema'),
    ('Pruebas', r'^pruebas?\b(?!.*(pendiente|sin hacer|por hacer))|^comprobad|^comprobaciones|^como se (ha )?prob|^verificad'),
    ('Qué no está probado', r'no (esta |se ha |se )?(com)?probad|sin probar|falta (por )?probar|^limites|^riesgos'),
    ('Cómo se deshace', r'(como se |para )?(deshac|reviert|revertir)|vuelta atras|^rollback'),
]
VERSION = ('Versión o canales', r'^version|^canales')
A_CLIENTES = ('agentes/', 'comun/', 'pagina/', 'pagina-works/', 'versiones/',          # carrear-fuente
              '.claude-plugin/', 'plugins/', 'conector/src/', 'conector/public/', 'conector/wrangler.toml')  # carrear-kit (el mismo archivo en los dos repos)
TAREA = re.compile(r'(?i)\b(?:issues?|tarea|ficha|mejora|propuesta|close[sd]?|fix(?:e[sd])?|resolve[sd]?|cierra|resuelve)\b(?:(?!ningun|encima|sobre)[^\n]){0,40}?(?:#\d+|\b[pm]-?\d{4}[\w-]*|\bd-\d{8}[\w-]*)|/issues/\d+|\bsin tarea\s*:\s*\S.{7,}')
MINIMO = 15                                                             # letras: «sí» u «ok» no explican nada


def plano(s):
    s = re.sub(r'^[\W\d_]+', '', s)                                    # «🧪 Pruebas» y «3. Pruebas» valen igual
    s = ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', re.sub(r'[*_`#¿?:]', '', s)).strip()


def apartados(texto):
    """[(título sin acentos, contenido)]. Un título es una línea «## …» o una que empieza en negrita.
    Un subtítulo no cierra su apartado: su texto cuenta también para el título de encima."""
    texto = re.sub(r'<!--.*?-->', '', (texto or '').replace('\r', ''), flags=re.S)
    out, en_codigo = [], False
    if len(re.findall(r'(?m)^\s*```', texto)) % 2:                     # un bloque sin cerrar no se traga lo que viene detrás
        i = texto.rindex('```')
        texto = texto[:i] + texto[i + 3:]
    for l in texto.split('\n'):
        if l.lstrip().startswith('```'):
            en_codigo = not en_codigo
        m = None if en_codigo else re.match(r'^(#{1,6})\s+(.+)$', l)
        n = None if en_codigo or m else re.match(r'^\s*(?:[-*+]\s+)?\*\*(.+?)\*\*\s*(.*)$', l)
        if m:
            out.append([len(m[1]), plano(m[2]), ''])
        elif n:
            out.append([7, plano(n[1]), n[2] + '\n'])
            for o in reversed(out[:-1]):                                # la negrita es también contenido de su título «##»
                if o[0] < 7:
                    o[2] += l + '\n'
                    break
        elif out:
            for o in ([out[-1]] if out[-1][0] < 7 else [out[-1]] + next(([x] for x in reversed(out) if x[0] < 7), [])):
                o[2] += l + '\n'
    for i, (nivel, _, cont) in enumerate(out):                          # sube el texto de los subtítulos «###»
        if nivel < 7:
            for niv2, _, c2 in out[i + 1:]:
                if niv2 <= nivel:
                    break
                if niv2 < 7:
                    out[i][2] += c2
    return [(t, c) for _, t, c in out]


def con_texto(c):
    c = re.sub(r'(?m)^\s*(?:[-*+]|\d+[.)])\s*\[ \].*$', '', c)                          # una casilla sin marcar es una promesa, no una prueba
    c = re.sub(r'\((una o dos frases|decisión, fecha|carrear-)[^)]*\)', '', c)
    return len(re.findall(r'\w', c)) >= MINIMO


def revisar(cuerpo, archivos=()):
    """Lista de lo que falta."""
    ap, falta = apartados(cuerpo), []
    pide = list(APARTADOS)
    if any(a.startswith(A_CLIENTES) for a in archivos):
        pide.append(VERSION)                                            # llega a clientes: hay que decir en qué versión
    for nombre, patron in pide:
        if not any(re.search(patron, t) and con_texto(c) for t, c in ap):
            falta.append(nombre)
    if not TAREA.search(re.sub(r'<!--.*?-->', '', cuerpo or '', flags=re.S)):
        falta.append('Tarea: «Issue: #NN», una ficha (p-…, m-…) o «Sin tarea: motivo»')
    return falta


def api(ruta):
    r = urllib.request.Request('https://api.github.com' + ruta, headers={
        'Authorization': 'Bearer ' + os.environ['GH_TOKEN'], 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(r, timeout=30) as x:
        return json.load(x)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--cuerpo'); ap.add_argument('--archivos'); ap.add_argument('--borrador', action='store_true')
    a = ap.parse_args()
    if a.cuerpo:
        cuerpo, borrador = Path(a.cuerpo).read_text(encoding='utf8'), a.borrador
        archivos = Path(a.archivos).read_text(encoding='utf8').split('\n') if a.archivos else []
    else:
        base = f'/repos/{os.environ["GITHUB_REPOSITORY"]}/pulls/{int(os.environ["PR_NUMERO"])}'
        pr = api(base)
        cuerpo, borrador, archivos = pr.get('body') or '', pr['draft'], []
        for n in range(1, 31):
            trozo = api(f'{base}/files?per_page=100&page={n}')
            archivos += [f['filename'] for f in trozo]
            if len(trozo) < 100:
                break
    falta = revisar(cuerpo, archivos)
    txt = 'Documentación completa.' if not falta else 'Falta en la descripción:\n' + '\n'.join(f'- {f}' for f in falta) + \
          '\n\nSe arregla editando la descripción; no hace falta subir nada. Los apartados están en la plantilla: .github/pull_request_template.md'
    print(txt)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8') as f:
            f.write(txt + '\n')
    if falta and borrador:
        print('::warning::Es un borrador: complétalo antes de marcarlo como listo')
    elif falta:
        print('::error::Descripción incompleta: ' + '; '.join(falta))
    return 1 if falta and not borrador else 0


if __name__ == '__main__':
    sys.exit(main())
