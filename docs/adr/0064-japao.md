# 0064 — Japão por prefeitura e município

## Contexto
Pedido: resultados do Japão tão completos quanto possível, com o MIC (総務省, soumu.go.jp), a NDL, o e-Stat e o sage-elections.

## Decisão
- Fontes (`scripts/japao/montar.py`, leitor em `scripts/japao/ler.py`): planilhas dos «結果調» do MIC — Câmara dos Representantes 2009–2026 (45ª–51ª) e Câmara dos Conselheiros 2007–2025 (21ª, 23ª–27ª) por prefeitura: eleitorado (有権者数), votos totais e inválidos, e votos por partido. Antes disso o MIC só publica PDF; a 22ª (2010) não tem as tabelas de resultado no site.
- Quatro cargos: `proporcional` (Representantes, voto no partido, slug `AAAA`), `distrital` (distritos uninominais somados por partido, `dist-AAAA`), `conselheiros` (voto nacional, `cons-AAAA`) e `conselheiros-pref` (circunscrições das prefeituras, `consp-AAAA`). Independentes juntos; partidos só municipais vão a «Outros partidos (shoha)», como o MIC faz por prefeitura.
- Por município (2024 e 2026): as planilhas «市区町村別得票数» (por bloco do proporcional e por prefeitura nos distritos). Distritos (区) das cidades designadas por distrito; pedaços de um município dividido entre distritos eleitorais somados. Totais conferem com os da prefeitura.
- Malha (`scripts/japao/malha.sh`): N03 do MLIT (01/01/2021) simplificado pelo SmartNews SMRI (japan-topography), id = código JIS. Hamamatsu (22130) inteira, porque redividiu os distritos em 2024. Nomes latinos (`nomes-latinos.json`): o nome do COD-AB da OCHA cuja área contém o município, com o nome japonês entre parênteses.
- Cores fixas dos partidos principais em `montar.py`; Japão entra na Suposição (referência: proporcional de 2024).

## Consequências
- Por município não há eleitorado nem votos inválidos (o MIC não publica nessas planilhas).
- Conselheiros por município e as eleições locais não entraram; o e-Stat e o sage-elections não trouxeram nada além das tabelas do MIC.
