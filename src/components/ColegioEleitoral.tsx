'use client';
/** Eleições indiretas da ditadura (ADR 0091): presidente no Congresso / Colégio Eleitoral (1964–1985), com o hemiciclo
 * dos votos, e os governadores e senadores biônicos. Fonte: Wikipedia em português (scripts/wiki/colegio.py). */
import { useState } from 'react';
import Link from 'next/link';
import DiagramaArco, { type GrupoArco } from './DiagramaArco';
import COLEGIO from '@/lib/colegio.json';
import { DITADURA, definirAnoCores, paletaDoPartido } from '@/lib/cores';

interface Cand { nome: string; partido: string; votos: number; vice?: string }
interface Pres { ano: number; data: string; orgao: string; cands: Cand[]; abstencoes?: number; ausencias?: number; brancos?: number; abstencoesAusencias?: number; notaVice?: string; fonte: string }
const C = COLEGIO as { presidente: Pres[]; governadores: Record<string, { estado: string; nome: string }[]>; senadores1978: { estado: string; uf: string; nome: string; partido: string }[]; fonteBionicos: string };

const CINZA = { abstencoes: '#9e9e9e', ausencias: '#cfcfcf', brancos: '#e8e8e8', abstencoesAusencias: '#b8b8b8' };
const ROTULO = { abstencoes: 'Abstenções', ausencias: 'Ausências', brancos: 'Em branco', abstencoesAusencias: 'Abstenções e ausências' };
const SEM_PARTIDO = ['#2e7d32', '#6d4c41'];

// ditadura (ADR 0147): as cores da ARENA (azul) e do MDB (vinho) do mapa; PDS e PMDB de 1985 são os herdeiros deles
const BIPARTIDARIO: Record<string, string> = { ARENA: 'ARENA', PDS: 'ARENA', MDB: 'MDB66', PMDB: 'MDB66' };
export function cor(partido: string, ano: number, ordem = 0) {
  if (!partido) return SEM_PARTIDO[ordem % 2];
  const b = BIPARTIDARIO[partido];
  if (b && ano <= 1985) return DITADURA[b][Math.min(ordem, 2)]['50'];
  definirAnoCores(ano);
  const p = paletaDoPartido(partido);
  return (ordem && p.reservas[ordem - 1] ? p.reservas[ordem - 1] : p.principal)['60'] ?? '#888';
}

export default function ColegioEleitoral({ anoInicial }: { anoInicial?: number }) {
  const [ano, setAno] = useState(anoInicial && C.presidente.some((p) => p.ano === anoInicial) ? anoInicial : 1985);
  const e = C.presidente.find((p) => p.ano === ano)!;
  const vistos = new Map<string, number>();
  const grupos: GrupoArco[] = [
    ...e.cands.map((c) => {
      const o = vistos.get(c.partido) ?? 0;
      vistos.set(c.partido, o + 1);
      return { nome: `${c.nome}${c.partido ? ` (${c.partido})` : ''}`, cor: cor(c.partido, ano, o), n: c.votos };
    }),
    ...(['brancos', 'abstencoes', 'abstencoesAusencias', 'ausencias'] as const).filter((k) => e[k]).map((k) => ({ nome: ROTULO[k], cor: CINZA[k], n: e[k]! })),
  ];
  const total = grupos.reduce((a, g) => a + g.n, 0);
  const votantes = e.cands.reduce((a, c) => a + c.votos, 0);
  const gov = C.governadores[String(ano === 1969 ? 1970 : ano)];
  const anoGov = ano === 1969 ? 1970 : ano;
  const senPorPartido = new Map<string, number>();
  if (ano === 1978) for (const s of C.senadores1978) senPorPartido.set(s.partido, (senPorPartido.get(s.partido) ?? 0) + 1);

  return (
    <main className="colegio">
      <p className="colegio-volta"><Link href="/">← Sigoli.TSE</Link></p>
      <h1>Eleições indiretas, 1964–1985</h1>
      <p className="colegio-lead">
        Na ditadura o presidente era escolhido pelo Congresso (1964–1969) e depois pelo Colégio Eleitoral (deputados,
        senadores e delegados das Assembleias, 1974–1985); governadores e um terço do Senado (1978) também eram
        indiretos, os «biônicos». Não há voto por município: quem votava eram os parlamentares.
      </p>
      <div className="colegio-anos" role="tablist" aria-label="Eleição">
        {C.presidente.map((p) => (
          <button key={p.ano} type="button" role="tab" aria-selected={p.ano === ano} className={p.ano === ano ? 'ativo' : ''} onClick={() => setAno(p.ano)}>{p.ano}</button>
        ))}
      </div>

      <section className="colegio-bloco">
        <h2>Presidente, {e.data}</h2>
        <p className="colegio-sub">{e.orgao}: {total} membros; {votantes} votos em candidatos.</p>
        <DiagramaArco grupos={grupos} titulo={`Presidente ${ano}`} />
        <p className="colegio-nota"><Link href={`/diagrama?ano=${ano}`}>Editar e baixar este diagrama (SVG/PNG)</Link></p>
        <table className="colegio-tabela">
          <thead><tr><th>Candidato</th><th>Vice</th><th>Partido</th><th>Votos</th><th>%</th></tr></thead>
          <tbody>
            {e.cands.map((c, i) => (
              <tr key={c.nome} className={i === 0 ? 'eleito' : ''}>
                <td>{c.nome}{i === 0 ? ' (eleito)' : ''}</td><td>{c.vice ?? '—'}</td><td>{c.partido || 'sem partido'}</td>
                <td>{c.votos}</td><td>{((100 * c.votos) / votantes).toFixed(2).replace('.', ',')}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        {e.notaVice ? <p className="colegio-nota">{e.notaVice}</p> : null}
        <p className="colegio-fonte">Fonte: {e.fonte}. A votação por estado ainda não está no site.</p>
      </section>

      {gov ? (
        <section className="colegio-bloco">
          <h2>Governadores biônicos escolhidos em {anoGov}</h2>
          <p className="colegio-sub">Eleitos pelas Assembleias Legislativas, com o nome indicado pelo governo militar.</p>
          <ul className="colegio-lista">{gov.map((g) => <li key={g.estado}><b>{g.estado}</b> {g.nome}</li>)}</ul>
          <p className="colegio-fonte">Fonte: {C.fonteBionicos}.</p>
        </section>
      ) : null}

      {ano === 1978 ? (
        <section className="colegio-bloco">
          <h2>Senadores biônicos (1978)</h2>
          <p className="colegio-sub">Um senador por estado, eleito pelo colégio eleitoral de cada estado (Pacote de Abril, 1977).</p>
          <DiagramaArco grupos={[...senPorPartido].map(([p, n], i) => ({ nome: p, cor: cor(p, 1978, 0) || SEM_PARTIDO[i % 2], n }))} titulo="Senadores biônicos 1978" />
          <ul className="colegio-lista">{C.senadores1978.map((s) => <li key={s.uf}><b>{s.estado}</b> {s.nome} ({s.partido})</li>)}</ul>
          <p className="colegio-fonte">Fonte: {C.fonteBionicos}.</p>
        </section>
      ) : null}
    </main>
  );
}
