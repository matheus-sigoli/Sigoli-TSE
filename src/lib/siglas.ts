/** Siglas como o diretor padronizou na planilha «Partidos e federações» (ADR 0146): o site mostra estas no lugar das
 * variantes que vêm das fontes. Só a exibição muda; cores e logos continuam achando o partido pelos apelidos. */
const SIGLA: Record<string, string> = {
  PCDOB: 'PCdoB', 'PC do B': 'PCdoB', 'PC DO B': 'PCdoB', PODE: 'PODEMOS', SOLIDARIEDADE: 'SD', PATRI: 'PATRIOTA',
  'PT do B': 'PTdoB', 'PT DO B': 'PTdoB', PTDOB: 'PTdoB',
};
// federações na ordem da planilha (PT/PCdoB/PV, PSDB/CIDADANIA, PSOL/REDE, PRD/SD, UNIÃO/PP)
const FEDERACOES = ['PT/PCdoB/PV', 'PSDB/CIDADANIA', 'PSOL/REDE', 'PRD/SD', 'UNIÃO/PP'];
const sigla = (s: string) => SIGLA[s.trim()] ?? s;
const fed = (lista: string) => {
  const ps = lista.split('/').map(sigla), k = [...ps].sort().join('/');
  return FEDERACOES.find((f) => f.split('/').sort().join('/') === k) ?? ps.join('/');
};

interface ComPartido { partido?: string; vices?: { partido?: string }[]; composicao?: string; coligacao?: string }
/** troca as siglas dos candidatos, vices e composições de um arquivo de resultado (mexe no próprio objeto) */
export function padronizarSiglas<T>(arq: T): T {
  const cands = (arq as { cands?: ComPartido[] } | null)?.cands;
  if (!Array.isArray(cands)) return arq;
  for (const c of cands) {
    if (c.partido) c.partido = sigla(c.partido);
    for (const v of c.vices ?? []) if (v.partido) v.partido = sigla(v.partido);
    // «Federação … (PT/PC do B/PV)» e listas «PSB, PT/PC do B/PV»: cada sigla padronizada e a federação na ordem dela
    if (c.composicao) c.composicao = c.composicao.replace(/[^,()]+(?:\/[^,()]+)+|[^,()/]+/g, (t) => t.replace(t.trim(), t.includes('/') ? fed(t.trim()) : sigla(t.trim())));
  }
  return arq;
}

// shortcut: checagem mínima na carga do módulo, sai do bundle com o minificador se não falhar
if (padronizarSiglas({ cands: [{ partido: 'PC do B', composicao: 'PSB, PT/PC do B/PV' }] }).cands[0].composicao !== 'PSB, PT/PCdoB/PV') console.error('padronizarSiglas quebrou');
