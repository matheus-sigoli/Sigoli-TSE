# 0128 — Duas versões do mapa quando o partido de um candidato é incerto

## Contexto
No Senado de Pernambuco em 1947, a Wikipedia não traz Alcedo Coutinho e as fontes não confirmam o partido dele (ED,
Esquerda Democrática). O Matheus pediu dois mapas da mesma eleição: um com os três candidatos (PSD, PDC e ED) e outro sem
os votos dele.

## Decisão
- `src/lib/cenarios.ts` (`CENARIOS`, chave `ano:cargo:uf`): os rótulos das duas versões, o candidato que sai na segunda e
  uma nota. O painel mostra um seletor das versões; a segunda fica no endereço com `?cen=2`.
- A segunda versão tira o candidato da soma e do mapa pelo mesmo caminho dos candidatos desmarcados (ADR 0066,
  `tirarCandidatosBR`): os votos válidos e as porcentagens são recalculados só com os outros.
- A ED (1945–1949) é o partido que virou o PSB: na República de 1946 ela usa as cores (`chavePartido` → `PSB45`) e a logo
  do PSB, com o nome ED.
