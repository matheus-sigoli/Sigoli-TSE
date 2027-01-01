# 0147 — Diagrama: partido e tom, legenda, sem fundo; ARENA e MDB; o mapa como tabela

Data: 2027-01-01 · Status: aceita

- **Criador de diagrama**: cada linha escolhe o partido da paleta e o tom (10–100%), como o seletor de cor dos mapas, ou uma
  cor livre; opções de legenda (sem ela o hemiciclo vai para o meio), % , fundo transparente (padrão) e texto preto ou
  branco. A prévia mostra o xadrez da transparência.
- **Ditadura**: no colégio e no diagrama, ARENA (e o PDS de 1985) em azul #04368A e MDB (e o PMDB de 1985) em vinho
  #8E1F1E, as cores do bipartidarismo dos mapas (`DITADURA` em lib/cores.ts), em vez das cores geradas.
- **Votos por estado das eleições indiretas**: modelo de planilha «Colégio eleitoral por estado.xlsx» (ano × estado ×
  candidato) para o diretor preencher; o mapa por estado com o diagrama embaixo (e no slide) entra quando os dados
  chegarem — os vídeos indicados não estão acessíveis às ferramentas do Claude.
- **O mapa como tabela** (analista): «Ver como tabela (N)» no canto do mapa abre a lista dos lugares com o vencedor,
  ordenável por lugar ou por vencedor — alternativa acessível ao mapa.
- Enxugado: `scripts/datacross-1996-cidades.py` e `scripts/extrair/ocr_tabela.py` (sem nenhuma referência) e os
  `__pycache__` que estavam no git.
