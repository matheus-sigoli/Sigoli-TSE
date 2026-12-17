# 0047 — Colômbia: presidenciais 1958–2022 por departamento e município

## Contexto
Primeiro país da leva da América Latina sugerida a partir do PoliWave (Colômbia, Equador, Bolívia, Paraguai, Costa Rica).
A Registraduría Nacional del Estado Civil publica no CEDAE («Datos para la democracia») um CSV por eleição presidencial,
de 1958 a 2018, com os votos de cada candidato por município (códigos DIVIPOLA do DANE; consulados no departamento 9).
2022 não está no CEDAE; a 1ª volta mesa a mesa (escrutínio definitivo) foi entregue pela Registraduría à MOE, que a
publicou em xlsx. A 2ª volta de 2022 (Google Sheets apagadas) e 2026 (portal da Registraduría atrás de um WAF que recusa
IPs de nuvem) não têm, por ora, fonte aberta que os robôs do site alcancem.

## Decisão
- Explorador simples (ADR 0036): departamentos (n1, código DANE de 2 dígitos) e municípios (n3, 5 dígitos).
- `scripts/paises/co-baixar.sh` (workflow «Fontes Colômbia») baixa os CSV do CEDAE, o xlsx da MOE e o COD-AB da OCHA/HDX
  (limites do DANE, 2020) para o ramo `co-fontes`; `scripts/colombia/malha-prep.py` + `scripts/paises/malha-simples.mjs`
  fazem a malha; `scripts/colombia/montar.py` monta os dados.
- Brancos = votos en blanco; nulos = nulos + não marcados. Sem eleitorado por município na fonte: inscritos 0 (sem
  comparecimento). Consulados vão para `ext`. Unidades antigas sem código atual (corregimientos das antigas
  intendências) entram no departamento e no país, sem lugar no mapa.
- Percentuais sobre os votos a candidatos (padrão do explorador); a nota avisa que o oficial colombiano inclui o branco.
- Cores pelo partido (liberal vermelho, conservador azul, Polo amarelo, La U laranja, Centro Democrático azul-claro,
  Colombia Humana/Pacto Histórico roxo…). Nomes pelo uso corrente («Gustavo Petro», «Noemí Sanín»).
- As datas de 1958 e 1978 no CEDAE são as das legislativas; usamos as das presidenciais (4/5/1958 e 4/6/1978).

## Consequências
- 22 eleições, ~1,5 MB de dados e ~10 MB de malha.
- Próximos passos: 2022 (2ª volta) e 2026 entraram só por departamento, das tabelas da Wikipedia (scripts/colombia/wiki.py); falta o município quando houver fonte alcançável. Mesas/puestos não têm malha pública.
