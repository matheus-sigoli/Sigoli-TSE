# 0058 — Colômbia 2026 por município (preconteo da Registraduría)

## Contexto
2026 (1º e 2º turno) estava só por departamento (Wikipedia). O CEDAE ("Datos para la democracia") vai até 2019 e a MOE publicou o mesa a mesa só do 1º turno de 2022. O usuário sugeriu os sites DecideColombia/DecidePerú, que marcam `noai` e são compilações privadas — não usados.

## Decisão
- Fonte: os portais oficiais de pré-contagem da Registraduría (`resultadosprecpresidente2026-1v` e `-2v.registraduria.gov.co`, arquivos `/json/ACT/PR/{código}.json`). Eles recusam servidores de nuvem (o GitHub Actions nem resolve o nome), então os dados foram lidos pelo navegador do app no computador do Matheus e salvos em dois textos (ramo `co-preconteo-fontes`).
- `scripts/colombia/preconteo-2026.py` converte os códigos da Registraduría nos do DANE pelo nome (com uma tabela de exceções), grava `2026.json` e `2026-2t.json` com município, departamento, eleitorado (censo) e exterior (consulados). Os totais batem exatamente com o total nacional da fonte.
- Nuevo Belén de Bajira (2022) não está na malha do DANE: somado a Riosucio.

## Consequências
2026 ganha mapa por município e comparecimento. O 2º turno de 2022 continua por departamento: o portal daquele ano saiu do ar e não há base aberta por município.
