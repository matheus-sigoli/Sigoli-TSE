# 0052 — Municipais de 2008, 2004 e 2000 por zona, bairro e local

## Contexto
O Matheus viu que, nas municipais de 2008 para trás, o mapa da cidade ficava vazio. Antes de 2010 o TSE não publica o
cadastro de locais; `scripts/zonas-locais.mjs` monta os locais pelo detalhe da votação por seção, mas só lia as seções
de Governador/Presidente. Numa municipal não há esses cargos: 0 locais, 0 zonas, arquivos `zonas-cidade` vazios.

## Decisão
- Municipal: os locais vêm das seções de Prefeito (11) e Vereador (13).
- Nome, bairro e ponto: o local com o mesmo código no ano com cadastro (ou já montado) mais próximo; antes de 2006 a
  base geocodificada de Hidalgo et al. (v0.16) entra pelos códigos de 2006.
- 2000: o detalhe por seção não tem `NR_LOCAL_VOTACAO`. Cada seção vai para o local em que a mesma seção (município,
  zona, número) votou em 2004; a seção que não existia em 2004 fica num local sem ponto da sua zona («seções sem local
  conhecido»), que entra no total da zona mas não no mapa.
- `semLocais` saiu de 2008, 2004 e 2000 em `src/lib/anos.ts`: aparecem Zonas, Bairros e Locais.

## Consequências
- Em 2000 o local de cada seção é aproximado pelo de 2004; o rodapé do mapa diz de que ano são as áreas.
