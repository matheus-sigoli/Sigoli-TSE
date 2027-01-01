# 0146 — Diagrama de parlamento, municípios sem local em cinza, siglas padronizadas

Data: 2027-01-01 · Status: aceita

- **Diagrama** (`/diagrama`, link «Diagrama» no topo): o usuário declara partidos ou candidatos (com detalhe: vice,
  coligação), cadeiras ou votos, cor, e as abstenções/nulos; o hemiciclo (`lib/arco.ts`, o mesmo do colégio) sai em SVG
  e em PNG 1920 × 1080 para slide. As eleições indiretas de 1964–1985 e o Senado biônico de 1978 são pontos de partida;
  a página do colégio tem o link «Editar e baixar este diagrama». O mapa por estado dessas eleições espera a tabela de
  votos por estado do diretor.
- **Locais de votação antigos** (antes de 2008): o fundo do mapa (todos os municípios, também os sem local no ano, que
  foram criados depois) fica cinza por baixo das áreas, em vez de buraco (`fundoCinza` no Mapa).
- **Vices de Presidente**: os arquivos por zona, local, bairro e exterior de 1994 e 1998 não tinham o vice; copiado do
  arquivo nacional (mesmo número).
- **Siglas**: `lib/siglas.ts`, da planilha do diretor, troca na carga dos resultados as variantes (PC do B, PCDOB → PCdoB;
  PODE → PODEMOS; SOLIDARIEDADE → SD; PATRI → PATRIOTA; PT do B → PTdoB) e põe as federações na ordem dele
  (PT/PCdoB/PV, PSDB/CIDADANIA, PSOL/REDE, PRD/SD, UNIÃO/PP). Cores e logos seguem pelos apelidos de sempre.
- Enxugado (analista): exports sem uso (`deltaE`, `FUNDO_MAPA`, `temPresidente`, `provinciaPorSlug`, `NOME_EMIGRACAO`),
  `pastaLogo` repetida no Simulador, cor do colégio reaproveitada no diagrama.
