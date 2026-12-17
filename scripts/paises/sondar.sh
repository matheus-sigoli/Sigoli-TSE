#!/bin/bash
# Lista os arquivos de dados do CEDAE (Registraduría) embutidos na página (roda no Actions).
curl -sS -L -m 90 -o /tmp/r 'https://cedae.registraduria.gov.co/datos-para-la-democracia/resultados-electorales/descarga-datos'
sed 's/\\u002F/\//g; s/\\\//\//g; s/\\"/"/g' /tmp/r | grep -oE '[A-Za-z0-9_./:-]*uploads/[A-Za-z0-9_.%-]+' | sort -u | sed 's/^/U /' | head -600
grep -o 'presidencia[^"]\{0,120\}' /tmp/r | sort -u | head -80 | sed 's/^/P /'
