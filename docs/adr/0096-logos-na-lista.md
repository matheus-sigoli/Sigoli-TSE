# 0096 — Logo do partido na lista de resultados

## Contexto
A lista do painel mostrava um círculo na cor do partido com o número do candidato. O Matheus pediu a logo do partido, com um contorno na cor do partido além do contorno branco que a logo já tem.

## Decisão
- A escolha da logo (período da logo, coligação, filiação do candidato) saiu do gerador de slides para `src/lib/logos.ts` (`acharLogos`, `useLogos`), usada pelo slide e pelo painel.
- No painel do Brasil, cada linha com logo mostra a logo num círculo com fundo branco e anel de 3 px na cor do partido (`.avatar-logo`); sem logo, continua o círculo com o número.
- Os exploradores dos outros países seguem com o círculo por enquanto.
