// Worker do site (ADR 0122): só para /api/* (run_worker_first); o resto são os arquivos estáticos, servidos sem rodar
// este código. Guarda as visitas e o log do painel administrativo num Durable Object (SQLite), que o Worker do painel
// (sigoli-tse-admin, protegido pelo Cloudflare Access) lê.
import { DurableObject } from 'cloudflare:workers';

const ROBO = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor/i;

export class Painel extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS visitas (dia TEXT, pagina TEXT, pais TEXT, n INTEGER, PRIMARY KEY (dia, pagina, pais))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS log (quando TEXT, email TEXT, acao TEXT, detalhe TEXT)`);
  }
  visita(pagina, pais) {
    const dia = new Date().toISOString().slice(0, 10);
    this.sql.exec(`INSERT INTO visitas (dia, pagina, pais, n) VALUES (?, ?, ?, 1) ON CONFLICT (dia, pagina, pais) DO UPDATE SET n = n + 1`, dia, pagina, pais);
  }
  registrar(email, acao, detalhe = '') {
    this.sql.exec(`INSERT INTO log (quando, email, acao, detalhe) VALUES (?, ?, ?, ?)`, new Date().toISOString(), email, acao, detalhe);
    this.sql.exec(`DELETE FROM log WHERE rowid IN (SELECT rowid FROM log ORDER BY quando DESC LIMIT -1 OFFSET 5000)`);
  }
  resumo(dias = 30) {
    const desde = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);
    const q = (s, ...a) => [...this.sql.exec(s, ...a)];
    return {
      total: q(`SELECT COALESCE(SUM(n), 0) AS n FROM visitas`)[0].n,
      porDia: q(`SELECT dia, SUM(n) AS n FROM visitas WHERE dia >= ? GROUP BY dia ORDER BY dia`, desde),
      paginas: q(`SELECT pagina, SUM(n) AS n FROM visitas WHERE dia >= ? GROUP BY pagina ORDER BY n DESC LIMIT 50`, desde),
      paises: q(`SELECT pais, SUM(n) AS n FROM visitas WHERE dia >= ? GROUP BY pais ORDER BY n DESC LIMIT 30`, desde),
      log: q(`SELECT quando, email, acao, detalhe FROM log ORDER BY quando DESC LIMIT 200`),
    };
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/visita' && req.method === 'POST') {
      try {
        if (!ROBO.test(req.headers.get('user-agent') || '')) {
          const { p } = await req.json().catch(() => ({}));
          const pagina = typeof p === 'string' && p.startsWith('/') ? p.slice(0, 120) : '/';
          await env.PAINEL.get(env.PAINEL.idFromName('sigoli-tse')).visita(pagina, req.cf?.country || '??');
        }
      } catch {}
      return new Response(null, { status: 204 });
    }
    if (url.pathname.startsWith('/api/')) return new Response('Não encontrado', { status: 404 });
    return env.ASSETS.fetch(req);
  },
};
