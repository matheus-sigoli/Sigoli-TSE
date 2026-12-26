'use client';
/** Hemiciclo do colégio eleitoral (ADR 0091): uma bolinha por voto, pintada pelo candidato (ou abstenção/ausência). */
import { useEffect, useMemo, useState } from 'react';
import { arco } from '@/lib/arco';

export interface GrupoArco { nome: string; cor: string; n: number }

export default function DiagramaArco({ grupos, titulo }: { grupos: GrupoArco[]; titulo?: string }) {
  const cad = useMemo(() => arco(grupos.map((g) => g.n)), [grupos]);
  // as cores dos partidos dependem das escolhas do usuário (guardadas no navegador): desenha só depois de montar
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  if (!montado) return <figure className="arco" aria-busy="true" />;
  const r = Math.max(0, ...cad.map((c) => c.r));
  const total = grupos.reduce((a, g) => a + g.n, 0);
  return (
    <figure className="arco">
      <svg viewBox={`${-(r + 0.01)} ${-(r + 0.01)} ${2 + 2 * r + 0.02} ${1 + 2 * r + 0.02}`} role="img" aria-label={`${titulo ?? 'Colégio eleitoral'}: ${grupos.map((g) => `${g.nome} ${g.n}`).join(', ')}`}>
        {cad.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={c.r} fill={grupos[c.grupo]?.cor ?? '#888'} />)}
        <text x="1" y="0.97" textAnchor="middle" className="arco-total">{total}</text>
      </svg>
      <figcaption>
        {grupos.map((g) => (
          <span key={g.nome} className="arco-item"><i style={{ background: g.cor }} />{g.nome} <b>{g.n}</b></span>
        ))}
      </figcaption>
    </figure>
  );
}
