# ADR 0026 — Exportar os resultados da tela e planilha base de consulta

- Status: Aceita
- Data: 06/12/2026

## Contexto
O autor quer baixar os resultados por município (por candidato, com os votos) para consultar fora do site.

## Decisão
- O menu de baixar do mapa ganha **Planilha (CSV)**, ao lado de SVG e PNG (`src/lib/exportar.ts`).
- Uma linha por unidade da tela (município, zona, bairro, local de votação ou estado) e concorrente com voto
  (majoritário: candidato; proporcional: partido, nominais + legenda). Colunas: Ano, Cargo, Turno, UF, Código, Unidade,
  Tipo, Número, Concorrente, Partido, Votos, % válidos, Vencedor na unidade, Eleitorado, Comparecimento, Votos válidos,
  Brancos, Nulos.
- Exporta o recorte da tela: a cidade aberta, a região escolhida ou a seleção somada; sem recorte, todas as unidades do
  arquivo (no Brasil, todos os municípios).
- CSV com ";", vírgula decimal e BOM UTF-8, para o Excel em português abrir direto, com acentos (sem biblioteca nova).
- **Planilha base** `docs/planilhas/Sigoli.TSE - consulta por município.xlsx` (gerada por `scripts/planilha-base.py`):
  a aba Resultados tem as mesmas colunas do CSV (cola-se o CSV por cima); a aba Consulta, com o município escolhido
  numa lista, mostra por fórmula (SUMIFS, INDEX/MATCH, RANK) os votos, % e posição de cada concorrente, os totais e o
  vencedor, e confere a soma com os votos válidos. Vem com o exemplo do Presidente 2022, 1º turno, no Ceará.
