# 0122 — Painel administrativo (visitas, cobertura dos mapas, log)

## Decisão
- **Visitas**: o site manda um aviso a cada página aberta (`src/components/Visitas.tsx`, `sendBeacon` para `/api/visita`),
  sem cookie nem identificação; o Worker do site passa a ter código só para `/api/*` (`run_worker_first`), o resto segue
  só arquivos estáticos. As visitas (dia, página, país) e o log do painel ficam num Durable Object com SQLite (`Painel`).
- **Painel**: Worker próprio, `sigoli-tse-admin` (`cloudflare/admin-worker.js`, `wrangler.admin.jsonc`), com o endereço
  workers.dev inteiro atrás do Cloudflare Access (login por código no e-mail). Os e-mails permitidos ficam só na
  política do Access e no segredo `ADMIN_EMAILS` do Worker, nunca no repositório; o código confere de novo o e-mail que o
  Access manda. Abas: visitas (por dia, páginas, países), mapas (cobertura por ano, cargo, turno e UF: completo, parcial,
  só o total; zonas, bairros, locais, cidades detalhadas) e log (cada entrada e aba aberta, com o e-mail).
- **Cobertura**: `scripts/cobertura.py` gera `admin/cobertura.json` (fora do git), que vai junto no deploy do painel.
- O painel confere o token do Access (`Cf-Access-Jwt-Assertion`: assinatura com as chaves da equipe, público, emissor e
  validade), não só o cabeçalho de e-mail, que pode ser forjado por quem chama o endereço direto. Sem os segredos
  `ACCESS_TEAM` e `ACCESS_AUD`, ninguém entra. Deploy pelo Workers Builds (build: `python3 scripts/cobertura.py`).
