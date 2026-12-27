# 0112 — Prefeitos antigos por município (DataCross)

## Contexto
O DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz) reúne eleições de prefeito de 1947 a 1992 por município em
alguns estados (TRE-CE, TRE-PB, TRE-SC, TRE-MS, Fundação Seade). O site só tinha prefeito antigo das cidades de São Paulo e do Rio
(ADR 0099).

## Decisão
- `scripts/datacross-prefeitos.py` monta, para cada eleição `el_pref_{ano}_{turno}` com resultado por município, o arquivo do
  estado no formato municipal (candidatos com `mun`, votos por município) e o resumo `br.json` (vencedor por município, prefeitos
  por partido, `fonte`).
- As cidades de São Paulo e do Rio continuam com os arquivos da cidade (ADR 0099). Municípios fora da malha do ano ficam de fora;
  estado com menos de 3 municípios na malha (só a capital por zona: Curitiba 1954/58/62/85, São Paulo 1978) ou com a maioria fora
  da malha (PB 1962/66) não entra.
- `zonas-datacross.json` ganha `prefeitos` ({ano: {turno: [ufs]}}); `prefeitosDataCross` em anos.ts libera as páginas do
  estado e do Brasil. Anos novos: 1951, 1959, 1964, 1968, 1969 (PB) e 1976 (CE, PB, SP).
- O rodapé usa a `fonte` do resumo quando ele é municipal.
