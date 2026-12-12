# 0032 — Argentina: eleições presidenciais por departamento (1922–2023)

## Contexto
Depois da Espanha (ADR 0031), o Matheus pediu a Argentina com "muitos detalhes igual do Brasil", usando os resultados do
projeto 257arg (azha2005.github.io/257arg) e a malha de departamentos que ele enviou (geoBoundaries ARG ADM2). Escolhas
dele: todos os anos, presidente (1º turno), 2º turno (ballotage) e PASO; locais de votação depois.

## Decisão
- **Rotas**: `/argentina/{eleição}?prov={província}` (a província no parâmetro, não no caminho: o site precisa caber em 20 mil arquivos no Worker; endereços antigos são redirecionados pela página 404); eleição = ano (`2023`), `2023-2t`, `2023-paso`, `1973-03`/`1973-09`.
  24 eleições: 1922, 1928, 1937, 1946, 1958, 1963, 1973 (março e setembro), 1983–2023, 2º turno de 2015 e 2023 e PASO
  de 2011 a 2023. Sem 1951 (o 257arg só tem a Capital) e sem as anteriores a 1922 (colégio eleitoral, sem dado por
  departamento).
- **Dados** (`scripts/argentina/montar.py`): os `dataset_*.json` dos atlas do 257arg (Juan Cruz Rodríguez Paolini,
  dados CC BY 4.0), com os votos por partido em cada unidade. Cada partido vai para o candidato nacional pela cor do
  atlas (empate: pelo vencedor das unidades); o que não tem candidato nacional fica em "Outros partidos". Províncias que
  o atlas só tem inteiras ("solid") viram uma área só. O total nacional usa a tabela oficial dos candidatos (via
  Wikipedia, no atlas); o resto é a soma das províncias. % sobre os votos positivos, como na Argentina.
- **PASO**: cada lista interna é um pré-candidato (Bullrich e Larreta separados); o botão "Agrupações" soma as listas.
- **Malha** (`scripts/argentina/malha.mjs`): os 526 departamentos do geoBoundaries (IGN 2020, CC BY 3.0 IGO), com os
  províncias corrigidas pela base de 2010 do INDEC (o geoBoundaries põe os partidos do Gran Buenos Aires na Capital,
  Tafí del Valle e Juan B. Alberdi em Catamarca e o Rivadavia santiaguenho em Córdoba). Cada eleição tem as suas
  unidades (departamentos do censo mais próximo, circunscrições da Capital, comunas desde 2011, seções eleitorais
  bonaerenses em 1963). A correspondência é espacial: 14×14 pontos de amostra de cada departamento atual caem nos
  polígonos do censo da época (bases 1869–2022 de Rodríguez e De Grande, CEUR-CONICET, via 257arg) e a maioria decide;
  nos censos de 1980 em diante, o departamento de mesmo nome entra direto. Departamentos atuais que caem na mesma
  unidade são fundidos; unidade antiga menor que um departamento atual é somada a ele. A Capital com circunscrições
  (até 2007) vira uma área só. Eleições com a mesma partição dividem o arquivo `/geo/ar/{assinatura}.json`.
- **Explorador** (`ExploradorArgentina.tsx`) no molde do da Espanha: departamentos ou províncias, abas 1º turno / 2º
  turno / PASO do ano, foco no candidato com "Degradê do %" ou "Só onde venceu", shift + clique soma, cores do atlas
  (listas da mesma frente em tons da cor dela).

## Consequências
- Mapas antigos têm áreas em cinza onde a fonte não tem dado (territórios nacionais sem voto até 1951, províncias sem
  detalhe) e áreas fundidas onde a divisão mudou.
- Locais de votação (DINE, por escola, 2011+) ficam para a próxima etapa.
