#!/usr/bin/env node
// Limite de arquivos por Worker da Cloudflare (ADR 0141): 20 mil por versão. Avisa a partir de 18 mil e para o build a
// partir de 19.500, para não publicar um Worker que a Cloudflare recusa (queda de 24/12, ADR 0080).
// Uso: node scripts/limite-arquivos.mjs PASTA [PASTA…]
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
const contar = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? contar(join(d, e.name)) : 1), 0);
let falhou = false;
for (const d of process.argv.slice(2)) {
  const n = contar(d);
  const msg = `${d}: ${n.toLocaleString('pt-BR')} arquivos (limite 20.000)`;
  if (n >= 19500) { console.error(`ERRO ${msg}: divida a pasta em outro Worker antes de publicar`); falhou = true; }
  else if (n >= 18000) console.warn(`AVISO ${msg}: perto do limite`);
  else console.log(msg);
}
process.exit(falhou ? 1 : 0);
