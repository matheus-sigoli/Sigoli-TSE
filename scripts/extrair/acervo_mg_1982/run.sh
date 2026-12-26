#!/bin/bash
D="/mnt/user-data/uploads/Acervo de Mapas - Governador/Resultado/1982-MG-Eleições gerais por município 2.pdf"
p=$1; f=$(printf %03d $p)
[ -s /tmp/acv/mg82/ocr/$f.tsv ] && exit 0
pdftoppm -r 300 -gray -png -f $p -l $p "$D" /tmp/acv/mg82/ocr/x$f >/dev/null 2>&1
img=$(ls /tmp/acv/mg82/ocr/x$f*.png | head -1)
OMP_THREAD_LIMIT=1 tesseract $img /tmp/acv/mg82/ocr/$f --psm 11 -l por tsv >/dev/null 2>&1
mv $img /tmp/acv/mg82/ocr/$f.png
