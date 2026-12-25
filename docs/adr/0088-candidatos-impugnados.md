# 0088 — Candidatos impugnados

## Contexto
O Matheus quer poder contar os candidatos impugnados (ex.: Anthony Garotinho, governador do RJ em 2026, 274.411 votos
anulados) para ter uma base melhor. O site já mostrava quem teve votos «anulados sub judice» (selo «Votos anulados», sem
percentual, nunca vence), mas a API do TSE, depois da retotalização, tira do arquivo quem teve os votos anulados de vez.

## Decisão
- `scripts/anulados-2026.mjs` (workflow «Impugnados 2026», ramo `anulados-2026-dados`): devolve aos arquivos de 2026
  quem teve voto não válido e falta no site, a partir dos dados abertos (votação por candidato); quem estava na urna
  (cadastro com situação de totalização) e sumiu da votação é contado na votação por seção da UF, pelo número na urna.
  Entra no fim da lista, com `anulado`, o vice do cadastro e os votos por município.
- Site: «Contar os candidatos impugnados» (`?impugnados=1`, só majoritário) soma os votos anulados nos válidos — tirando
  dos nulos só a parte que o TSE pôs nos nulos (a que não fica fora de válidos + brancos + nulos) —, dá percentual e deixa
  o impugnado vencer no mapa, com o selo «Impugnado, votos contados». Os eleitos continuam os oficiais.

## Limites
- Zonas, bairros e locais de 2026 não têm os candidatos devolvidos (só o estado e os municípios).
