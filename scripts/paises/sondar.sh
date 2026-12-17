#!/bin/bash
# Diagnóstico de fontes (roda no Actions).
for f in docs/preconteo-escrutinios-api.md docs/historical-elections-data-sources.md docs/registraduria-e14-architecture.md; do
  echo "## $f"; curl -sS "https://raw.githubusercontent.com/dertilo/elecciones-colombia-2026/HEAD/$f"
done
