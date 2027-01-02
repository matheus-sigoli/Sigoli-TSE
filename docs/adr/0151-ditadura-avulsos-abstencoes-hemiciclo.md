# 0151 — Ditadura: votos avulsos por candidato, abstenções no candidato único, hemiciclo no slide

## Contexto
Depois do ADR 0150, o usuário pediu: separar os votos «Outros» em candidatos, mesmo com 1 ou 2 votos; nas eleições de
candidato único, descontar as abstenções para a porcentagem não ficar em 100%, com um aviso; Castelo Branco na cor da
ARENA, mas sem partido; e, no slide, o hemiciclo embaixo do mapa, sem legenda, só com o total embaixo.

## Decisão
- `scripts/ditadura-colegio.py`: cada votado avulso vira um candidato (partido da época: Juarez Távora PDC, Dutra PSD,
  Milton Campos UDN, Mazzilli e Auro PSD; Sanchez Galdeano sem partido conhecido, em branco).
- Candidato único (1964 Presidente, 1964 Vice no 2º escrutínio, 1966): as abstenções entram como o «candidato»
  `_ABSTENCOES` (cinza, `ABSTENCAO` em cores.ts) e a base da porcentagem (`t[3]`) passa a incluir quem se absteve;
  a fonte avisa. Em 1966 o vídeo não dá as abstenções por estado: só o total (471 membros, 294 votos; Wikipedia e
  Folha de S.Paulo de 4/10/1966).
- `Candidato.cor`: partido só para a cor (Castelo Branco «SEM PARTIDO» na cor da ARENA).
- Slide (`DadosSlide.diagrama`): nas eleições indiretas de 1964 a 1985, a área do mapa cede a parte de baixo ao
  hemiciclo (lib/arco) e ao total; as abstenções ficam fora dos candidatos do slide e entram no hemiciclo, em cinza,
  no fim. O Vice de 1964 mostra «Primeiro/Segundo escrutínio».
