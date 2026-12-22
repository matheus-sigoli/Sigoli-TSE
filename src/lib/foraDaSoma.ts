/** Candidatos desmarcados (ADR 0066): quem o usuário tira da lista sai da soma e do mapa; os percentuais e os vencedores
 * passam a contar só os marcados. Vale para a eleição na tela (troca de eleição, cargo ou turno: todos voltam). */
import { useCallback, useState } from 'react';
import type { Arquivo, ArquivoResultado, Totais } from './dominio';

export function useForaDaSoma<T = number>(chave: string) {
  const [estado, setEstado] = useState<{ chave: string; fora: Set<T> }>({ chave, fora: new Set() });
  const fora = estado.chave === chave ? estado.fora : (VAZIO as Set<T>);
  const alternar = useCallback((i: T) => setEstado((e) => {
    const f = new Set(e.chave === chave ? e.fora : []);
    if (f.has(i)) f.delete(i); else f.add(i);
    return { chave, fora: f };
  }), [chave]);
  const limpar = useCallback(() => setEstado({ chave, fora: new Set() }), [chave]);
  return { fora, alternar, limpar };
}
const VAZIO: Set<unknown> = new Set();

/** linha densa [..., votos do candidato 0, 1, ...] a partir de `base`: zera os desmarcados (cópia) */
export function zerarLinha(l: number[], fora: Set<number>, base: number): number[] {
  const r = l.slice();
  for (const i of fora) if (base + i < r.length) r[base + i] = 0;
  return r;
}
export function zerarRegistros<T extends Record<string, number[]> | undefined>(m: T, fora: Set<number>, base: number): T {
  if (!m) return m;
  const r: Record<string, number[]> = {};
  for (const k in m) r[k] = zerarLinha(m[k], fora, base);
  return r as T;
}

/** Brasil (ADR 0066): majoritário sem os candidatos desmarcados (pelo id); os votos deles saem também dos válidos */
export function tirarCandidatosBR<A extends Arquivo | null | undefined>(arq: A, fora: Set<string>): A {
  if (!arq || !fora.size || arq.resumo || arq.tipo !== 'maj') return arq;
  const a = arq as ArquivoResultado;
  const idx = a.cands.map((c, i) => (fora.has(c.id) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return arq;
  const valido = idx.filter((i) => !a.cands[i].anulado);
  const tira = (t: Totais, c: number[]): [Totais, number[]] => {
    const t2 = [...t] as Totais, c2 = c.slice();
    for (const i of valido) t2[3] -= c[i] ?? 0;
    for (const i of idx) c2[i] = 0;
    return [t2, c2];
  };
  const [tt, tc] = tira(a.total.t, a.total.c);
  const mun: ArquivoResultado['mun'] = {};
  for (const k in a.mun) { const r = a.mun[k]; const [t, c] = tira(r.t, r.c); mun[k] = { ...r, t, c }; }
  return { ...a, total: { ...a.total, t: tt, c: tc }, mun } as A;
}
