# Vídeo de instalación (tarjetas, EN/ES/FR)

1. `OUT=<carpeta>/frames python3 render.py en es fr` — dibuja cada escena con Playwright (Chromium del sistema o `CHROME=<ruta>`), con las fuentes e imágenes de `conector/public`.
2. Desde `<carpeta>` (con copia de `build.py` y `scenes.py`): `MUSICA=<archivo de audio> [VOL=-16dB] python3 build.py en es fr` → `out/install-<idioma>.mp4` y su póster.
   Sin la música original, se puede reutilizar la pista del vídeo publicado: `ffmpeg -i conector/public/video/install-es.mp4 -vn -c:a copy musica.m4a` y `VOL=0dB` (ya lleva el volumen y los fundidos).
3. Copiar `out/*` a `conector/public/video/`.

Nombres: el plugin se llama como aparece en Claude (`PLUGIN = "carrear"` en scenes.py, el «name» de marketplace.json); en Beta la página dice «carrear-beta». Etiquetas de claude.ai: las no comprobadas están en `LABELS_UNVERIFIED`.
