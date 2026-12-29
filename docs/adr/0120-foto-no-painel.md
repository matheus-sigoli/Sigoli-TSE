# 0120 — Foto do candidato no painel

## Decisão
Na lista de candidatos do painel, quando o banco de fotos (ADR 0093, `/fotos/fotos.json`) tem a do candidato, ela entra
no lugar da bolinha do partido: quadrada, fundo branco, contorno da cor do candidato, com a logo do partido menor
embaixo. A foto é achada como nos slides (`acharFoto`: nome, ano mais próximo, a subpasta do cargo; no estado, a da
subpasta do estado vale só nele). Sem foto, fica a logo do partido (ou o número).
