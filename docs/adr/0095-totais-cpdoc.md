# 0095 — Senador e Vice-Governador de 1945 a 1962 pelo banco do CPDOC

## Contexto
Nos anos de 1945 a 1962, Senador e Vice-Governador só existiam nos estados do acervo por município (PB, PE, RS, CE...). O agente pesquisador (docs/pesquisa-eleitoral.md) procurou resultados por município de todas as eleições antigas: não há base legível por máquina por município para essas lacunas (a fonte oficial completa, os «Dados Estatísticos» do TSE, está só em PDF escaneado), mas o FGV CPDOC publica os totais por estado digitados desses volumes (org. Jairo Nicolau).

## Decisão
- Os totais dos estados que faltavam entram em `data/oficial/{ano}.csv` (fonte em cada linha) e o pipeline de sempre (`oficial.py` → `resumo-br.mjs` → `estados.py` → `juntos.py` → `pintam.mjs`) cria os arquivos só com o total; o mapa pinta o estado inteiro.
- Os achados do agente ficam em `data/pesquisa/` (mapa de fontes `fontes-1945-1965.md` e `fontes-1966-1990.md`, totais e tabelas por município), para a próxima rodada.

## Limites
- Senador 1945: a soma dos candidatos difere do total publicado em seis estados (diferença pequena, registrada no mapa de fontes).
- Divergências de Governador entre o CPDOC e o site (PI e PE 1947, PR 1955, BA 1962, GB 1965) ficaram anotadas, sem mudar o site.
