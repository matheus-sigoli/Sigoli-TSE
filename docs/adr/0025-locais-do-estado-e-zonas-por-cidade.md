# ADR 0025 — Locais de votação do estado inteiro; zonas presas a uma cidade

- Status: Aceita
- Data: 06/12/2026

## Contexto
Os locais de votação só apareciam com a cidade aberta ou com uma região escolhida. E a visão "Zonas" do estado usava a
área de cada zona eleitoral inteira: uma zona que atende várias cidades virava uma mancha só, com um resultado só, por
cima de municípios diferentes.

## Decisão
- **Locais no estado**: o "Ver por" do estado passa a ter Municípios | Zonas | Locais nos anos com locais de votação
  (`temLocais`). Sem região, Locais mostra todos os locais do estado num mapa só (a mesma montagem da região, com todas
  as cidades: `useMalhaRegiao` com a chave `estado`); com região, só os dela. Trocar de estado mantém Locais.
- **Zonas por cidade**: a visão Zonas do estado usa as áreas e os resultados de `zonas-cidade` (`{ibge}-{zona}`): cada
  zona conta numa cidade só. A cidade com uma zona aparece inteira, com o nome dela; a com várias, dividida
  ("Fortaleza · Zona 1"). A região (ex.: RM de Fortaleza) também vale em Zonas e recorta as zonas das cidades dela.
- O contador de vitórias conta essas zonas (sem "+ Capital").

## Consequências
- O estado inteiro por locais baixa a área de cada cidade (centenas de arquivos pequenos em SP e MG): a primeira
  abertura demora mais; depois fica em cache.
- O arquivo `zonas/{uf}.json` (zona inteira, várias cidades) deixa de ser usado pelo site.
