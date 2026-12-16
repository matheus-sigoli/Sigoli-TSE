'use client';
/**
 * "Estados": escolher vários estados (províncias, regiões, departamentos…) e ver só eles, juntos, no nível mais fino
 * que houver (locais de votação, seções, circuitos, distritos); o total soma os escolhidos. Usado no Brasil (Filtros) e
 * nos outros países (Consulta).
 */
import { useEffect, useMemo, useState } from 'react';
export default function SeletorEstados(p: {
  rotulo: string; itens: [string, string][]; valor: Set<string> | null; nivelFino: string;
  aoAplicar: (ids: string[] | null) => void;
}) {
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(p.valor ?? []));
  const chaveValor = p.valor ? [...p.valor].sort().join(',') : '';
  useEffect(() => { setMarcados(new Set(chaveValor ? chaveValor.split(',') : [])); }, [chaveValor]);
  const alternar = (k: string) => setMarcados((m) => { const n = new Set(m); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const itens = useMemo(() => [...p.itens].sort((x, y) => x[1].localeCompare(y[1], 'pt')), [p.itens]);
  const mudou = [...marcados].sort().join(',') !== chaveValor;
  return (
    <details className="seletor-estados" open={!!p.valor || undefined}>
      <summary className="campo-rotulo">
        {p.rotulo}{p.valor ? ` · ${p.valor.size} escolhido${p.valor.size === 1 ? '' : 's'}` : ''}
      </summary>
      <div className="seletor-estados-lista" role="group" aria-label={p.rotulo}>
        {itens.map(([k, n]) => (
          <label key={k}><input type="checkbox" checked={marcados.has(k)} onChange={() => alternar(k)} /> {n}</label>
        ))}
      </div>
      <div className="seletor-estados-acoes">
        <button type="button" className="botao-pequeno" disabled={!marcados.size || !mudou} onClick={() => p.aoAplicar([...marcados])}>
          Ver {marcados.size || ''} por {p.nivelFino}
        </button>
        {p.valor || marcados.size ? <button type="button" className="botao-pequeno" onClick={() => { setMarcados(new Set()); p.aoAplicar(null); }}>Limpar</button> : null}
      </div>
    </details>
  );
}
