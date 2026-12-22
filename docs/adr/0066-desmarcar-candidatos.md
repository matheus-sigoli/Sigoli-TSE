# 0066 — Desmarcar candidatos

## Contexto
Pedido: poder desmarcar candidatos, tirando-os da soma e do mapa, para o resultado e o mapa contarem só os marcados.

## Decisão
- Cada linha da lista ganha um ✓ (aparece ao passar o mouse; no celular, sempre). Clicar tira o candidato da soma; ele vai para a caixa «Fora da soma», abaixo da lista, de onde volta com um clique («Marcar todos» volta todos).
- Os votos dos desmarcados são zerados em todas as linhas do arquivo (`src/lib/foraDaSoma.ts`): percentuais, vencedores, contagem de vitórias, degradê e foco passam a contar só os marcados. Comparecimento, abstenção, brancos e nulos não mudam.
- Brasil: só no majoritário (o proporcional tem a regra das sobras); os votos saem também dos válidos. A escolha é por id de candidato e vale para a eleição, o cargo, o turno e o estado ou cidade na tela; as cores continuam as do arquivo do estado.
- Demais países com o explorador simples (Chile, Peru, Uruguai, França, Colômbia, Bolívia, Paraguai, Costa Rica, Alemanha, Japão, Reino Unido): em todos os níveis, inclusive locais de votação.

## Consequências
- Argentina, Espanha, México, EUA e Portugal ainda não têm a função: cada um calcula o % sobre uma base diferente (votos totais, votantes, positivos) e pede um ajuste próprio.
- A escolha não vai para a URL: recarregar a página marca todos de novo.
