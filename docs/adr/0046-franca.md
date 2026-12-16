# 0046 — França

## Contexto
Pedido: levar o site a outros países com eleição direta para o executivo, a partir do PoliWave (que lista as fontes
oficiais de cada eleição) e do sistema eleitoral de cada país, por município e, onde der, por seção. Primeiro, a França.

## Decisão
- País no explorador simples: departamentos (n1) e comunas (n3), presidenciais de 2002 a 2022, 1º e 2º turno.
- Votos: "Données des élections agrégées" (data.gouv.fr, arquivos do Ministère de l'Intérieur), por bureau de vote,
  somados por comuna (`scripts/franca/baixar.py` no GitHub Actions, `scripts/franca/montar.py`).
- Malha: comunas e departamentos de 2024 e comunas associadas e delegadas (Etalab, contours-administratifs). Como as
  comunas se juntam com o tempo, cada eleição tem a sua malha (`/geo/fr/{ano}/`): antes da fusão, as antigas comunas
  aparecem com o contorno de comuna delegada (`scripts/franca/malha-prep.py`, `malha.mjs`).
- Ultramar em quadros a oeste da metrópole no mapa do país; no departamento, no lugar real.
- Ids: departamento = código de 2 caracteres do Ministério ("2A", "ZA" Guadeloupe…); comuna = código INSEE, com o
  departamento na frente no ultramar ("ZA97101").

## Consequências
- Comunas absorvidas sem virar delegadas ficam sem desenho (2002: 331 de 36.673).
- 2002–2012: a fonte não tem o exterior nem Nova Caledônia e Polinésia; brancos e nulos vêm juntos até 2012.
- Próximo passo: por bureau de vote, com os contornos do Etalab (REU), em 2022.
