# 0086 — França e Rússia com menos arquivos

## Contexto
França e Rússia somavam uns 2 mil arquivos (França 1.659, Rússia 341), a maior parte locais de votação por eleição e
malhas de comunas repetidas de um ano para o outro. O Matheus pediu para reduzir ao máximo sem perder resultado.

## Decisão
- Locais (`PaisSimples.locaisJuntos`): `public/data/{pasta}/locais/{n1}.json` = `{eleicao: locais}` com todas as eleições
  do n1, em vez de um arquivo por eleição. França: 1.010 → 102; Rússia: 249 → 83. O navegador baixa o arquivo uma vez e
  troca de eleição sem baixar de novo.
- França: a malha dos bureaux (antes `geo/fr/distritos/{dep}.json`) entra no mesmo arquivo, em `_malha`: 102 a menos.
- França: a malha de comunas de cada ano (`geo/fr/{ano}/{dep}.json`) fica num arquivo só quando as comunas são as mesmas
  em anos diferentes (o do ano mais recente); `src/lib/franca-malhas.json` diz de que pasta ler (`PaisSimples.malhaDe`).
  521 → 268.
- `scripts/locais-juntar.py` e `scripts/franca/malhas-juntar.py` refazem isso depois de gerar dados novos.

## Consequências
- França: 1.659 → 392 arquivos; Rússia: 341 → 175. Nenhum resultado sai.
- Simplificar a geometria dos bureaux (mapshaper) só tirava ~24% e criava interseções: ficou como estava.
