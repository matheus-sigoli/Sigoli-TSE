#!/usr/bin/env node
/** Lista as eleições fora da data ordinária (suplementares) nos arquivos de votação do TSE de cada ano. Só imprime. */
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { CDN, baixar, lerCsvDoZip, num, texto } from './lib/dadosabertos.mjs';

const ANOS = process.argv.slice(2).map(Number);
for (const ano of ANOS) {
  const z = join('.cache', `votacao_candidato_munzona_${ano}.zip`);
  await baixar(`${CDN}/votacao_candidato_munzona/votacao_candidato_munzona_${ano}.zip`, z);
  const grupos = new Map();
  await lerCsvDoZip(z, (n) => /_[A-Z]{2}\.csv$/i.test(n) && !/_BR(ASIL)?\.csv$/i.test(n), (f, c) => {
    const dt = String(f[c.DT_ELEICAO]).trim();
    const k = [dt, texto(f[c.NM_TIPO_ELEICAO] ?? ''), texto(f[c.DS_ELEICAO] ?? ''), f[c.SG_UF], num(f[c.CD_CARGO]), num(f[c.NR_TURNO]), f[c.SG_UE], texto(f[c.NM_UE] ?? '')].join(' | ');
    grupos.set(k, (grupos.get(k) ?? 0) + num(f[c.QT_VOTOS_NOMINAIS] ?? f[c.QT_VOTOS]));
  });
  rmSync(z, { force: true });
  const datas = new Map();
  for (const k of grupos.keys()) { const d = k.split(' | ')[0]; datas.set(d, (datas.get(d) ?? 0) + 1); }
  console.log(`\n===== ${ano}: datas ${[...datas].map(([d, n]) => `${d} (${n})`).join(', ')}`);
  for (const [k, v] of [...grupos].sort()) {
    const [dt, , , uf, cargo] = k.split(' | ');
    const ordinaria = new RegExp(`^\\d{2}/1[01]/${ano}$`).test(dt);
    if (ordinaria) continue;
    if (cargo === '13' ) continue; // vereador
    console.log(`${k} | votos ${v}`);
  }
}
