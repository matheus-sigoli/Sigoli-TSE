# ADR 0022 — Doação por PIX

- Status: Aceita
- Data: 29/11/2026

## Contexto
O projeto é independente e sem anúncios; o autor quer uma forma de receber apoio de quem usa o site.

## Decisão
- **Janela de doação** (`src/components/Doacao.tsx`, montada no layout) que abre **uma vez a cada visita**: na
  primeira página da sessão do navegador (`sessionStorage` `sigoli:pix-visto`); navegar entre anos, estados e cargos
  na mesma visita não reabre. Sem armazenamento disponível, abre a cada carregamento.
- Botão **"Apoie o projeto (PIX)"** fixo na coluna de filtros (no celular, no topo) e na página inicial, que reabre a
  janela.
- A janela tem o **QR Code** e o **PIX copia e cola** (BR Code estático do Banco Central, padrão EMV com CRC16), **sem
  valor**: quem doa escolhe no app do banco. Mostra só o recebedor (nome e cidade, que o BR Code exige).
- A chave é **aleatória** (atualização de 29/11/2026: antes era o celular) e **não aparece escrita** no site: vai só
  dentro do QR Code e do copia e cola.
- Chave e recebedor ficam em `scripts/pix.py`, que gera `src/lib/pix.ts` e `public/pix-qr.svg` (QR com a biblioteca
  `segno`). Trocar a chave = editar o script e rodá-lo; o site não depende de serviço externo nem de pacote novo.
- As capturas automáticas (`.github/capturas`) marcam a janela como vista, salvo `doacao: true` na página.

## Alternativas consideradas
- Janela só na primeira visita (e de novo dias depois): menos insistente; o autor preferiu a cada visita.
- Botões com valor sugerido (R$ 5/10/20/50): descartado; um QR só, valor livre.
- Serviço de doação (Apoia.se, Ko-fi, link de pagamento): taxa e dependência externa; o PIX direto é grátis.
