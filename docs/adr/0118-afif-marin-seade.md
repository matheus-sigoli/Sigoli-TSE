# 0118 — Afif (Senado 1990) e Marin (Senado 1986) por município, pela conta do Seade

## Contexto
As planilhas do Seade trazem os candidatos ao Senado por município, menos Guilherme Afif Domingos (PL, 1990) e José Maria
Marin (PFL, 1986, só em 6 municípios). O Seade explica que os votos deles «foram calculados retirando os votos Nulos,
Brancos e de demais candidatos do total de Comparecimento».

## Decisão
O «Histórico Eleitoral» do Seade (Eleições 1974-1996) dá, por município e cargo, o comparecimento, os brancos e os nulos;
foi lido município a município no navegador. A conta (em 1986, comparecimento × 2, porque cada eleitor votou em dois
senadores) está em `data/seade-senado-sp-1986-1990.csv`; `scripts/seade-afif-marin.py` aplica. Conferência: Marin soma
2.256.142 (o total oficial, contando os 6 municípios do Seade); Afif soma 2.491.665, 68 a mais que o que sobra dos
válidos oficiais (o total do estado fica com o oficial). A capital de 1986 fica com o número que o site já tinha (soma
das zonas). No mapa por zona eleitoral (`scripts/seade-afif-marin-zonas.py`): fora da capital, os dois por município como acima; nas
35 zonas da capital, Marin da planilha do Seade e Afif pela mesma conta, com o comparecimento, os brancos e os nulos de
cada zona do «Histórico Eleitoral» do Seade (`data/seade-zonas-sp-senado-1986-1990.json`, que também dá eleitorado e
abstenção às zonas). Conferência: Afif nas zonas da capital soma 591.442, o mesmo da capital no arquivo por município.
