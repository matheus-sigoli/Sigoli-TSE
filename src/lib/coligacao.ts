/** Composição da coligação, curta: partidos separados por vírgula, cada federação com os seus partidos juntos por «/»,
 * o partido (ou a federação) do candidato primeiro e o do vice em segundo. Ex.: «PT/PCdoB/PV, PSB, PSOL/REDE, PDT». */
const sigla = (s: string) => s.trim().replace(/\s+/g, '');

/** divide em « / » só fora dos parênteses */
function itens(comp: string): string[] {
  const r: string[] = [];
  let nivel = 0, atual = '';
  for (const ch of comp) {
    if (ch === '(') nivel++;
    if (ch === ')') nivel = Math.max(0, nivel - 1);
    if (ch === '/' && nivel === 0) { r.push(atual); atual = ''; } else atual += ch;
  }
  r.push(atual);
  return r.map((x) => x.trim()).filter(Boolean);
}

export function formatarComposicao(comp: string, partido?: string, vice?: string): string {
  const grupos = itens(comp).map((x) => {
    const m = x.match(/\(([^()]*)\)\s*$/);
    return m ? m[1].split('/').map(sigla).filter(Boolean) : [sigla(x)];
  });
  const tem = (g: string[], p?: string) => !!p && g.includes(sigla(p));
  const ordem = [...grupos].sort((a, b) => {
    const pa = tem(a, partido) ? 0 : tem(a, vice) ? 1 : 2, pb = tem(b, partido) ? 0 : tem(b, vice) ? 1 : 2;
    return pa - pb;
  });
  return ordem.map((g) => g.join('/')).join(', ');
}
