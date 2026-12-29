# 0125 — Município sem eleição fica em preto (Prefeito e Vereador)

## Contexto
No mapa municipal, município sem resultado aparecia em cinza, como se faltasse o dado. Muitos não tiveram eleição
naquele ano: o Distrito Federal (sem prefeito nem vereadores), Fernando de Noronha (distrito estadual de PE), as capitais,
áreas de segurança nacional e estâncias hidrominerais com prefeito nomeado (1966–1985), os mandatos desencontrados da
Paraíba e do Ceará nos anos 1940–60, e municípios ainda não instalados.

## Decisão
- `data/sem-eleicao-municipal.csv` (`ano;uf;ibge;municipio;situacao;motivo;fonte`), pesquisado com fonte pelo agente
  pesquisador-eleitoral; `scripts/sem-eleicao-municipal.py` gera `src/lib/semEleicaoMunicipal.ts` com as situações
  `sem_eleicao`, `nao_existia` e `eleicao_em_outra_data`. `falta_resultado` e `nao_confirmado` ficam fora: são lacunas.
- No mapa de Prefeito e Vereador por município, o município da lista sem votos fica em preto (`SEM_ELEICAO`), a dica diz
  "Sem eleição neste ano: <motivo>" e ele não conta como "sem resultado" no contador de vitórias.
- Macapá 2020: a eleição foi adiada para 6 e 20 de dezembro (apagão no Amapá); `municipal-tse.mjs` e `zonas-locais.mjs`
  passam a aceitar essas duas datas em 2020.
- 1998: Boa Vista do Cadeado, Boa Vista do Incra, Rolador (RS) e Santa Cruz do Xingu (MT), instalados em 2001, voltam
  ao município de origem na malha de 1998 (`fusoes.mjs`, `ateAno` 1998).
- A lista também vai para o painel administrativo (artefato interno, ADR 0122).
