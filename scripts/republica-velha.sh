#!/usr/bin/env bash
# República Velha (1889–1930, ADR 0098): refaz os anos a partir de data/tre/{ano}/*-ryden.csv e data/oficial/{ano}.csv.
# Antes (uma vez): as malhas do acervo em data/malhas-historicas/BR1872, BR1900, BR1911, BR1920 e BR1940
# (scripts/extrair/malha-municipal-acervo.py --zip …), e os extratores:
#   python3 scripts/extrair/ryden-republica-velha.py      (por município → data/tre/{ano}/{uf}-ryden.csv)
#   python3 scripts/extrair/ryden-estaduais.py --oficial  (totais dos estados → data/oficial/{ano}.csv)
# Uso: bash scripts/republica-velha.sh [ano …]
set -euo pipefail
cd "$(dirname "$0")/.."
ANOS="${*:-$(ls data/oficial | sed -n 's/^\(1[89][0-9][0-9]\)\.csv$/\1/p' | awk '$1>=1889 && $1<=1930')}"
MUNICIPAIS=" $(python3 -c "import json; print(' '.join(a for a in json.load(open('data/malhas-historicas/anos.json')) if 1889 <= int(a) <= 1930))") "
for ANO in $ANOS; do
  echo "== $ANO"
  mkdir -p "public/data/$ANO"
  # cargos estaduais e o Presidente por UF: tudo sai daqui (o br.json/estados.json do Presidente por estado ficam)
  rm -rf public/data/$ANO/{governador,vice-governador,senador}
  for c in presidente vice-presidente; do for f in public/data/$ANO/$c/1/[a-z][a-z].json; do
    case "$(basename "$f")" in br.json|estados.json) ;; *) [ -f "$f" ] && rm -f "$f" ;; esac; done; done
  if ls data/tre/$ANO/*.csv >/dev/null 2>&1; then
    python3 scripts/tre.py --ano "$ANO"
    python3 scripts/dobrar-malha.py --ano "$ANO"
  fi
  for c in presidente vice-presidente; do
    if ls public/data/$ANO/$c/1/[a-z][a-z].json 2>/dev/null | grep -qv '/br.json'; then
      python3 scripts/presidente-br.py --ano "$ANO" --cargo "$c"
    fi
  done
  python3 scripts/oficial.py --ano "$ANO"
  for c in governador vice-governador senador; do
    [ -d "public/data/$ANO/$c" ] && node scripts/resumo-br.mjs --ano "$ANO" --cargo "$c" --turno 1
  done
  python3 scripts/estados.py --ano "$ANO"
  if [[ "$MUNICIPAIS" == *" $ANO "* ]]; then node scripts/malha-historica.mjs --ano "$ANO" || echo "malha histórica de $ANO: mantida (sem o acervo das malhas aqui)"; fi
  python3 scripts/estados-malha.py --anos "$ANO"
  python3 scripts/juntos.py --ano "$ANO"
  node scripts/pintam.mjs --ano "$ANO"
done
python3 scripts/republica-velha-paginas.py
