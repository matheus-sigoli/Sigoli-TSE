/** Candidatos impugnados (ADR 0088): com «contar os impugnados» os votos anulados deles entram nos válidos, ganham
 * percentual e podem vencer no mapa. Eleição majoritária e Prefeito no arquivo da UF; o candidato fica marcado como `impugnado`. */
import type { Arquivo, ArquivoResultado, Totais } from './dominio';

/** majoritária, ou o arquivo da UF de uma eleição municipal (Prefeito: proporcional, um candidato por cidade) */
const contavel = (a: ArquivoResultado) => a.tipo === 'maj' || (a.municipal && (a.cargo === 'prefeito' || a.cargo === 'vice-prefeito'));
const votosDe = (a: ArquivoResultado, i: number) => (a.tipo === 'maj' ? a.total.c[i] ?? 0 : Object.values(a.mun).reduce((s, r) => {
  for (let j = 0; j < r.c.length; j += 2) if (r.c[j] === i) s += r.c[j + 1];
  return s;
}, 0));
export const temImpugnados = (a: Arquivo | null | undefined) =>
  !!a && !a.resumo && contavel(a as ArquivoResultado) && (a as ArquivoResultado).cands.some((c, i) => c.anulado && votosDe(a as ArquivoResultado, i) > 0);

export function contarImpugnados<A extends Arquivo | null | undefined>(arq: A): A {
  if (!temImpugnados(arq)) return arq;
  const a = arq as ArquivoResultado;
  const idx = a.cands.map((c, i) => (c.anulado ? i : -1)).filter((i) => i >= 0);
  // os anulados ficam fora de válidos, brancos e nulos (a diferença para o comparecimento); depois da retotalização,
  // quando o candidato sai do arquivo, o TSE os põe nos nulos: aí saem dos nulos
  const votosPorEleitor = a.cargo === 'senador' ? Math.max(1, a.vagas ?? 1) : 1;
  const prop = a.tipo !== 'maj';
  const idxSet = new Set(idx);
  // proporcional: c em pares [candidato, votos]
  const anuladosDe = (c: number[]) => {
    if (!prop) return idx.reduce((s, i) => s + (c[i] ?? 0), 0);
    let s = 0;
    for (let j = 0; j < c.length; j += 2) if (idxSet.has(c[j])) s += c[j + 1];
    return s;
  };
  const partidoIdx = a.cands.map((c) => a.partidos.findIndex((p) => p.sg === c.partido));
  const somarPartidos = (p: number[] | undefined, c: number[]) => {
    if (!prop || !p) return p;
    const p2 = [...p];
    for (let j = 0; j < c.length; j += 2) if (idxSet.has(c[j]) && partidoIdx[c[j]] >= 0) p2[partidoIdx[c[j]]] = (p2[partidoIdx[c[j]]] ?? 0) + c[j + 1];
    return p2;
  };
  const somar = (t: Totais, c: number[]): Totais => {
    const t2 = [...t] as Totais;
    const v = anuladosDe(c);
    const fora = Math.max(0, t2[1] * votosPorEleitor - t2[3] - t2[4] - t2[5]);
    t2[3] += v;
    t2[5] = Math.max(0, t2[5] - Math.max(0, v - fora));
    return t2;
  };
  const mun: ArquivoResultado['mun'] = {};
  for (const k in a.mun) { const r = a.mun[k]; mun[k] = { ...r, t: somar(r.t, r.c), ...(r.p ? { p: somarPartidos(r.p, r.c) } : {}) }; }
  return {
    ...a,
    cands: a.cands.map((c) => (c.anulado ? { ...c, anulado: undefined, impugnado: c.anulado } : c)),
    total: prop ? a.total : { ...a.total, t: somar(a.total.t, a.total.c) },
    mun,
  } as A;
}
