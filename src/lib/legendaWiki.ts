/** Legenda do mapa para a Wikipédia (ADR 0117): o texto em wikicódigo com as cores, as faixas de porcentagem e quantos
 * municípios cada candidato venceu em cada faixa. Turno único (ou decidido no 1º turno): o modelo de colunas
 * ({{col-start}} … {{Legend|cor|40% - 49% (n)}} … {{col-end}}); com 2º turno: o {{Switcher}} com os dois mapas, cada um
 * com a mesma legenda em colunas. */
import type { Visao } from './resultados';

export interface LegendaTurno { turno: number; visao: Visao; arquivo: string }

const titulo = (s: string) => s.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, (m) => m.toLowerCase());
export const rotuloFaixa = (k: number) => (k < 0 ? 'Vencedor, sem a porcentagem' : k >= 100 ? '100%' : k <= 10 ? 'Menos de 20%' : `${k}% - ${k + 9}%`);

interface Bloco { nome: string; partido: string; total: number; faixas: { cor: string; k: number; n: number }[]; /** votos válidos no recorte (fração) e cor principal (ADR 0145) */ pct: number; cor: string }

/** vencedores por candidato e faixa, do mapa como ele é pintado */
export function blocosDaLegenda(v: Visao): { blocos: Bloco[]; total: number; empates: number } {
  const porChave = new Map(v.candidatos.map((l) => [l.chave, l]));
  const conta = new Map<string, Map<string, number>>();
  let total = 0, empates = 0;
  for (const [id, quem] of v.vencedores ?? []) {
    total++;
    if (quem === 'empate') { empates++; continue; }
    const cor = v.cores.get(id);
    if (!cor) continue;
    const m = conta.get(quem) ?? new Map<string, number>();
    // mapa parcial (ADR 0121): onde a fonte só traz o vencedor, a cor-base dele vale «sem a porcentagem»
    const chave = v.parciais?.soVencedor.has(id) ? `${cor.toUpperCase()}|v` : cor.toUpperCase();
    m.set(chave, (m.get(chave) ?? 0) + 1);
    conta.set(quem, m);
  }
  const blocos: Bloco[] = [];
  for (const [chave, cores] of conta) {
    const l = porChave.get(chave);
    if (!l) continue;
    const kDe = new Map(Object.entries(l.faixas).map(([k, c]) => [c.toUpperCase(), Number(k)]));
    const faixas = [...cores].map(([c, n]) => { const [cor, so] = c.split('|'); return { cor, k: so ? -1 : kDe.get(cor) ?? 0, n }; }).filter((f) => f.k).sort((a, b) => a.k - b.k);
    blocos.push({ nome: titulo(l.nome), partido: l.partido, total: faixas.reduce((s, f) => s + f.n, 0), faixas, pct: l.pct, cor: l.faixas['50'] ?? faixas[faixas.length - 1]?.cor ?? '#888' });
  }
  blocos.sort((a, b) => b.total - a.total);
  return { blocos, total, empates };
}

function colunas(v: Visao, comContagem: boolean) {
  const { blocos, empates } = blocosDaLegenda(v);
  const l = ['{{col-start}}'];
  for (const b of blocos) {
    l.push('{{col-2}}', comContagem ? `'''${b.nome} (${b.total})'''` : `'''${b.nome} (${b.partido})'''`);
    for (const f of b.faixas) l.push(`{{Legend|${f.cor}| ${rotuloFaixa(f.k)} (${f.n})}}`);
  }
  if (empates) l.push('{{col-2}}', `{{Legend|#BDBDBD| Empate (${empates})}}`);
  l.push('{{col-end}}');
  return l.join('\n');
}

const ordinal = (t: number) => `${t}º turno`;

/** o texto da legenda: um turno → modelo 1; dois → {{Switcher}} (abre no 2º turno) */
export function legendaWiki(turnos: LegendaTurno[], o: { cargo: string; local: string; ano: number; doisTurnos: boolean; unidade?: string }): string {
  const un = o.unidade ?? 'município';
  if (turnos.length < 2) {
    const t = turnos[0];
    if (!t) return '';
    const quando = o.doisTurnos ? ` no ${ordinal(t.turno)}` : '';
    return `'''Candidato mais votado por ${un}${quando}:'''\n${colunas(t.visao, false)}`;
  }
  const partes = ['{{Switcher'];
  for (const t of [...turnos].sort((a, b) => a.turno - b.turno)) {
    const { total } = blocosDaLegenda(t.visao);
    partes.push(`| [[File:${t.arquivo}|300px]]<br>'''Candidato mais votado por ${un} no ${ordinal(t.turno)} (${total}):'''`);
    partes.push(colunas(t.visao, true));
    partes.push(`| Mapa do ${t.turno}.º turno da eleição para ${o.cargo.toLowerCase()} ${o.local} em ${o.ano}`);
  }
  partes.push(`|default=${turnos.length}`, '}}');
  return partes.join('\n');
}
