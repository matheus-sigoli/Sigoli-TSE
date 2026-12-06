/**
 * Exportar os resultados da tela numa planilha (ADR 0026): CSV com uma linha por unidade (município, zona, local…)
 * e concorrente, no formato da planilha base "Sigoli.TSE - consulta por município.xlsx" (aba Resultados).
 * Separador ";", vírgula decimal e BOM UTF-8: o Excel em português abre direto, com acentos.
 */
import type { ArquivoResultado } from './dominio';

export const COLUNAS = [
  'Ano', 'Cargo', 'Turno', 'UF', 'Código', 'Unidade', 'Tipo', 'Número', 'Concorrente', 'Partido', 'Votos', '% válidos',
  'Vencedor na unidade', 'Eleitorado', 'Comparecimento', 'Votos válidos', 'Brancos', 'Nulos',
] as const;

export interface Unidade { id: string; nome: string; uf: string }

const num = (x: number) => String(x);
const pct = (x: number) => (Math.round(x * 10000) / 100).toFixed(2).replace('.', ',');
const campo = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Majoritário: os candidatos; proporcional: os partidos (nominais + legenda). */
export function montarCsv(arq: ArquivoResultado, o: { ano: number; cargo: string; turno: number; tipoUnidade: string; unidades: Unidade[] }): string {
  const prop = arq.tipo === 'prop';
  const linhas: string[] = [COLUNAS.join(';')];
  for (const u of o.unidades) {
    const r = arq.mun[u.id];
    if (!r) continue;
    const votos = prop ? (r.p ?? []) : r.c;
    const conc = prop
      ? arq.partidos.map((p, i) => ({ n: p.n, nome: p.sg, partido: p.sg, v: votos[i] ?? 0 }))
      : arq.cands.map((c, i) => ({ n: c.n, nome: c.nome, partido: c.partido, v: c.anulado ? 0 : votos[i] ?? 0 }));
    const validos = r.t[3] || conc.reduce((s, c) => s + c.v, 0);
    const max = Math.max(0, ...conc.map((c) => c.v));
    const lider = conc.filter((c) => c.v === max && max > 0);
    for (const c of conc) {
      if (!c.v) continue;
      linhas.push([
        num(o.ano), o.cargo, `${o.turno}º`, u.uf.toUpperCase(), u.id, u.nome, o.tipoUnidade, c.n, c.nome, c.partido, num(c.v),
        validos ? pct(c.v / validos) : '', lider.length === 1 && lider[0] === c ? 'Sim' : '',
        num(r.t[0]), num(r.t[1]), num(validos), num(r.t[4]), num(r.t[5]),
      ].map(campo).join(';'));
    }
  }
  return '﻿' + linhas.join('\r\n') + '\r\n';
}
