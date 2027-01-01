# 0144 — Foto nacional só no estado de origem; logos do slide

Data: 2027-01-01 · Status: aceita

## Contexto
A foto de Presidente/Vice-Presidente (pasta nacional, `/fotos/brasil/`) valia em qualquer eleição estadual com o mesmo
nome: a do Alvaro Dias (PR) aparecia para o Álvaro Dias do Rio Grande do Norte. O diretor pediu que uma foto só seja
reaproveitada dentro do próprio estado ou para presidente/vice.

O analista externo também apontou que logos largas (PATRIOTA, 7:1) ficavam minúsculas e que, no modelo destaque, a logo
ficava em cima do rosto.

## Decisão
- `scripts/fotos-casa.py` (rodado no workflow «Fotos do Drive») grava `casa` em cada foto nacional do `fotos.json`: o
  único estado em que esse nome concorreu a governador, vice ou senador nos nossos dados. Nome presente em dois ou mais
  estados (ou em nenhum) fica sem `casa`.
- `acharFoto`: numa eleição estadual, a foto nacional do acervo só vale se `casa` for o estado (Milton Campos em MG, JK em
  MG, Caiado em GO). Foto de estado continua valendo para presidente/vice. Fotos da pasta local do usuário não mudam.
- Logo do partido escalada pela área (`√((0,9d)²/(w·h))`, máx. 2,4d × 1,05d). No destaque a foto ficou 30 px mais baixa e
  a logo vai na borda de baixo, metade para fora; na faixa, no canto de fora da foto; a dos candidatos menores ficou maior
  (46 px) no canto da foto. Titular sem foto mostra a silhueta.
- Drive: pastas `Estados/<estado>` criadas na raiz; `fotos-drive.mjs` já reconhece o estado em qualquer nível.
