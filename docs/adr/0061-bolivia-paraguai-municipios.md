# 0061 — Bolívia e Paraguai por município/distrito (e recintos na Bolívia)

## Contexto
Pedido: mapas da Bolívia por município e por recinto (local de votação), com o OEP, o datosbolivia e o Lab TecnoSocial; do Paraguai por distrito e por local de votação, com elecciones.gov.py e o OEE Paraguay. Até aqui (ADR 0050) os dois países eram só por departamento, com tabelas da Wikipedia.

## Decisão
- **Bolívia** (`scripts/bolivia/montar.py`): dados do OEP reunidos pelo projeto `datosbolivia/elecciones2025` (CC0): 1979–2020 em `resultados_historicos/` (departamento em 1979–1980, província em 1985–1993, município de 1997 em diante, mesa desde 2005, exterior desde 2009) e 2025 (1º e 2º turnos) mesa a mesa. Totais conferem com o OEP (2009 MAS 64,22%, 2025 PDC 32,06%, 2025-2t 54,96%).
  - Malha (`scripts/bolivia/malha.sh`): COD-AB da OCHA (HDX), com o código INE/OEP (DDPPSS) de cada município; 12 sem código ligados pelo nome. Níveis departamento → província → município.
  - Recintos (2014, 2020, 2025 e 2025-2t): ponto de `geo/2020` e `geo/2025/recintos.gpkg` do datosbolivia (chave asiento.recinto). Em 2005 e 2009 a fonte não tem o código do recinto.
  - Chaves e cores de 2005–2025 mantidas.
- **Paraguai** (`scripts/paraguai/montar.py`): dados abertos do TSJE (datos.gov.py, via Arquivo da Internet quando o portal está fora; elecciones.gov.py para 2026): presidente 1998–2023, Senado 2003–2023 (cargo `senado`, `sen-AAAA`) e intendentes 1996–2026 (cargo `intendente`, `int-AAAA`, por organização; as que não vencem distrito nem chegam a 1% vão a «Outros»). Eleitores pelo padrão por mesa. 1996–2001 só têm votos válidos.
  - Malha (`scripts/paraguai/malha.sh`): distritos do INE (censo 2022) do COD-AB. Distritos do TSJE ligados pelo nome (com correções à mão); 14 nomes sem área no censo ficam só no total do departamento.
- Fontes no ramo `bopy-fontes`.

## Consequências
- Paraguai sem mapa por local de votação: nem o TSJE (elecciones.gov.py, datos.gov.py, PDF de locais 2018) nem o OEE publicam coordenadas; ficaria para um casamento com escolas do MEC, se houver cadastro com pontos.
- Deputados, governadores e juntas do Paraguai (listas por departamento) não entraram.
