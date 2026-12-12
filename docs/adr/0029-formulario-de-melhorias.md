# ADR 0029 — Formulário de melhorias na página inicial

- Status: Aceita
- Data: 11/12/2026

## Contexto
O site é estático (Cloudflare Workers, sem servidor próprio) e queremos ouvir quem usa: erros nos dados, funções que
faltam, problemas no celular. A parte de mapas deve ficar limpa; o pedido vale só para a página inicial.

## Decisão
- Seção "Ajude a melhorar o site" (`src/components/Melhorias.tsx`) só na página inicial, depois de "Outras eleições",
  com link "Melhorias" no topo. Não aparece em nenhum mapa.
- Campos: tipo (Sugestão de melhoria, Erro nos dados, Problema no site, Outro), nota de 1 a 5 (opcional), mensagem
  (obrigatória, até 4.000 caracteres) e e-mail para resposta (opcional).
- As respostas vão para um **Google Forms** do Matheus: o site faz um POST `no-cors` para `formResponse` com os
  `entry.NNN` de cada pergunta (`src/lib/melhorias.ts`). O CSP libera `connect-src https://docs.google.com`.
- Enquanto o formulário não estiver configurado (`FORMULARIO_MELHORIAS = null`), a seção e o link não aparecem.

## Consequências
- Sem servidor nem banco nosso; as respostas ficam na planilha do Forms, vistas só pelo autor.
- Com `no-cors` o site não lê a resposta do Google: só detecta falha de rede. Se as perguntas do Forms mudarem, os
  `entry.NNN` precisam ser atualizados.
