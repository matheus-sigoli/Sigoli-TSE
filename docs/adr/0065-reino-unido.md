# 0065 — Reino Unido por circunscrição

## Contexto
Pedido: resultados do Reino Unido tão completos quanto possível (Electoral Commission, electionresults.parliament.uk, Commons Library, LEAP, Elections Centre, Plymouth).

## Decisão
- Fonte (`scripts/reinounido/montar.py`): a base aberta do site de resultados da Câmara dos Comuns (ukparliament/psephology): eleições gerais de 2010, 2015, 2017, 2019 e 2024 por circunscrição, mais a estimativa nocional de 2019 nas circunscrições de 2024 (Commons Library). Cadeiras conferem (2024: Labour 411, Conservative 121, Lib Dem 72…).
- Labour and Co-operative conta como Labour; só o independente mais votado de cada circunscrição fica em «Independentes»; partidos sem vitória e abaixo de 0,2% vão a «Outros».
- Nível 1: as nove regiões da Inglaterra (códigos ONS E12) e as três nações; id da circunscrição = região + código ONS.
- Malha (`scripts/reinounido/malha.sh`): circunscrições do ONS (BGC), de julho de 2024 e de dezembro de 2022 (as de 2010–2019, em `geo/uk/c2010`).
- Nomes dos partidos em inglês (a língua do país); entra na Suposição (referência 2024, vence o mais votado).

## Consequências
- 1918–2005 (Commons Library CBP-8647) ficou de fora: o site e os arquivos respondem com o desafio da Cloudflare a acessos automáticos, que não contornamos.
- Eleições locais (LEAP, Elections Centre, Plymouth) não entraram: são por ward, com malhas que mudam a cada revisão.
