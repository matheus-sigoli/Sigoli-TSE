# 0067 — Slide eleitoral 1920 × 1080

## Contexto
Pedido: montar slides de apresentação (1920 × 1080) com as informações do site, no estilo do modelo da pasta APRESENTAÇÃO: os dois primeiros nos lados, o mapa da eleição no meio, os demais embaixo, quadro na cor do partido atrás da foto e fundo em degradê nas cores dos partidos (forte nos lados, fraco no meio).

## Decisão
- No menu de baixar do mapa, «Slide» abre o gerador (`src/components/GeradorSlide.tsx`), um canvas de 1920 × 1080 com o resultado da tela: ano, turno, local, tipo de eleição, candidatos (nome, partido, %, votos, vitórias; no Brasil também vice e coligação), selos de eleito / 2º turno / fora, e o mapa da tela (o mesmo SVG do «Baixar SVG»). Desmarcados (ADR 0066) ficam fora.
- Cores: as do site (tabela e escolhas do usuário). Fundo: degradê horizontal da cor do 1º (esquerda) para a do 2º (direita), escurecido e mais fraco no meio.
- Fotos: o site não baixa fotos de candidatos; quem monta o slide escolhe as imagens no próprio computador (ficam só no navegador). Sem foto, o quadro fica na cor do partido com uma silhueta; o partido aparece num círculo com a sigla.
- Campos editáveis: ano, turno, local, eleição, titular (com foto opcional), mapa sim/não e quantos concorrentes embaixo (0–3). Sai em PNG.
- Fontes Montserrat e DM Sans, servidas pelo próprio site (next/font), como no modelo.
- Em todos os exploradores; no Brasil, só no majoritário.

## Consequências
- Logotipos dos partidos e fotos não vêm prontos (não há fonte aberta com licença para isso).
- O texto do slide sai em português; os campos podem ser editados antes de baixar.
