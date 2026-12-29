# 0122 — Painel administrativo (desfeito: virou um artefato interno)

## Histórico
Em 29/12/2026 o site ganhou um contador de visitas (Durable Object no Worker do site) e um Worker próprio para o painel,
atrás do Cloudflare Access. No mesmo dia o usuário preferiu não depender de nada da Cloudflare além dos arquivos
estáticos: o contador e o Worker do painel saíram (a migração v2 apaga o Durable Object `Painel`; depois o `main` sai
do wrangler.jsonc).

## Decisão
O painel administrativo é um artefato interno (privado, no claude.ai), não uma página do site. Ele lê:
- `scripts/cobertura.py` → cobertura dos mapas por ano, cargo, turno e UF (completo, parcial, só o total; zonas,
  bairros, locais, cidades detalhadas);
- `scripts/auditar-locais.py` → locais de votação sem resultado e inchados (ADR 0124);
- a lista de municípios sem eleição (ADR 0125).
Não há contagem de visitas.
