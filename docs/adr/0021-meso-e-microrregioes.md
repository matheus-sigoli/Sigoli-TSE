# ADR 0021 — Meso e microrregiões no filtro de região

- Status: Aceita
- Data: 29/11/2026

## Contexto
O filtro "Região" do estado tinha só as regiões do IBGE de 2017 (intermediárias, imediatas) e as metropolitanas. As
meso e microrregiões (divisão do IBGE de 1989/1990) já estavam em `public/geo/regioes.json` (scripts/regioes.mjs),
mas não apareciam, e são a divisão que a maior parte da bibliografia eleitoral usa, sobretudo para os anos antigos.

## Decisão
- O mesmo select ganha dois grupos antes dos de 2017: **Mesorregiões (IBGE 1989)** e **Microrregiões (IBGE 1989)**.
  Ordem: meso, micro, intermediárias, imediatas, metropolitanas.
- Os códigos não se confundem: meso com 4 dígitos, micro com 5, imediata/intermediária com prefixo `im`/`in`,
  metropolitana com `rm`. Escolher uma meso inclui as micros dela (o `pai`), como a intermediária inclui as imediatas.
- **Anos antigos**: a malha da época usa como código o da cidade-sede de hoje, então cada município antigo entra na
  região da sua sede. Funciona em todo ano com mapa por município, sem arquivo de regiões por ano.

## Alternativas consideradas
- Um seletor de "divisão" (1989 × 2017) antes da região: um passo a mais para pouco ganho.
- Trocar as regiões de 2017 pelas de 1989: perderia o que já estava no site.
