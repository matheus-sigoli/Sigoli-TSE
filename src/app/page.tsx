import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Idioma from '@/components/Idioma';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import paleta from '@config/paleta-partidos.json';
import { ELEICOES } from '@/lib/anos';
import type { ArquivoResultado, ArquivoResumo } from '@/lib/dominio';
import { pct, titulo, votos } from '@/lib/formato';
import './inicio.css';
import { BotaoApoie } from '@/components/Doacao';
import Melhorias from '@/components/Melhorias';
import AbasPaises from '@/components/AbasPaises';
import { ELEICOES_ES, ES_CORES, siglaCorES, type ArquivoES } from '@/lib/espanha';
import { ELEICOES_AR, corFrenteAR, type ArquivoAR } from '@/lib/argentina';
import { ANOS_US, COR_D, COR_R, DATAS_US, type ArquivoUS } from '@/lib/eua';
import { ELEICOES_PT, type ArquivoPT } from '@/lib/portugal';
import { ANOS_MX, DATAS_MX, type ArquivoMX } from '@/lib/mexico';
import { PAIS_CHILE } from '@/lib/chile';
import { PAIS_PERU } from '@/lib/peru';
import { PAIS_URUGUAI } from '@/lib/uruguai';
import { PAIS_FRANCA } from '@/lib/franca';
import { PAIS_COLOMBIA } from '@/lib/colombia';
import { PAIS_BOLIVIA } from '@/lib/bolivia';
import { PAIS_PARAGUAI } from '@/lib/paraguai';
import { PAIS_COSTARICA } from '@/lib/costarica';
import { PAIS_RUSSIA } from '@/lib/russia';
import { PAIS_ALEMANHA } from '@/lib/alemanha';
import { PAIS_JAPAO } from '@/lib/japao';
import { PAIS_ISRAEL } from '@/lib/israel';
import { PAIS_REINOUNIDO } from '@/lib/reinounido';
import { cargoDe, type ArquivoSimples, type PaisSimples } from '@/lib/simples';
import { FORMULARIO_MELHORIAS } from '@/lib/melhorias';

export const metadata: Metadata = {
  title: { absolute: 'Sigoli.TSE — Eleições 2026, município por município' },
  description:
    'Entenda como funcionam as eleições brasileiras e veja o resultado de 2026 para Presidente, Governador, Senador e Deputados em cada município, com dados oficiais do TSE.',
};

// Lido no build (página estática): números sempre iguais aos arquivos publicados.
const ler = <T,>(rel: string): T => JSON.parse(readFileSync(join(process.cwd(), 'public/data/2026', rel), 'utf8')) as T;

function numeros() {
  const p1 = ler<ArquivoResultado>('presidente/1/br.json');
  const p2 = ler<ArquivoResultado>('presidente/2/br.json');
  const dep = ler<ArquivoResumo>('deputado-federal/1/br.json');
  const gov = ler<ArquivoResumo>('governador/1/br.json');
  const sen = ler<ArquivoResumo>('senador/1/br.json');

  const segundo = p2.cands.map((c, i) => ({ ...c, votos: p2.total.c[i], pct: p2.total.c[i] / p2.total.t[3] }));
  const primeiro = p1.cands.slice(0, 5).map((c, i) => ({ ...c, votos: p1.total.c[i], pct: p1.total.c[i] / p1.total.t[3] }));
  const contar = (r: ArquivoResumo) => {
    const m = new Map<string, number>();
    for (const l of Object.values(r.eleitos)) for (const e of l) if (e.eleito) m.set(e.partido, (m.get(e.partido) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const vencedoresMun = new Map<string, number>();
  for (const r of Object.values(p2.mun)) {
    let i = 0;
    r.c.forEach((v, k) => { if (v > r.c[i]) i = k; });
    if (r.t[3]) vencedoresMun.set(p2.cands[i].nome, (vencedoresMun.get(p2.cands[i].nome) ?? 0) + 1);
  }
  const ufs2t = Object.keys(ler<ArquivoResumo>('governador/2/br.json').eleitos).length;
  return {
    segundo, primeiro, vencedoresMun,
    comparecimento2: p2.total.t[1] / p2.total.t[0],
    eleitorado: p2.total.t[0],
    camara: contar(dep),
    governadores1t: Object.values(gov.eleitos).filter((l) => l.some((e) => e.eleito)).length,
    ufs2t,
    senadores: contar(sen).reduce((s, [, n]) => s + n, 0),
    municipios: Object.keys(p2.mun).length,
  };
}

/** Espanha: as duas maiores bancadas de cada eleição, lidas no build */
function resumoES(slug: string) {
  try {
    const a = JSON.parse(readFileSync(join(process.cwd(), 'public/data/es/congreso', `${slug}.json`), 'utf8')) as ArquivoES;
    return a.partidos.map((p, i) => ({ s: p.s, cor: [ES_CORES[siglaCorES(p.k, p.s).slice(2)]].flat()[0] || '#888', e: a.es.e?.[i] ?? 0 })).sort((x, y) => y.e - x.e).slice(0, 2);
  } catch { return null; }
}

/** Argentina: os dois mais votados de cada eleição (na PASO, por agrupação), lidos no build */
function resumoAR(slug: string) {
  try {
    const a = JSON.parse(readFileSync(join(process.cwd(), 'public/data/ar/presidente', `${slug}.json`), 'utf8')) as ArquivoAR;
    const pos = a.nac.v.reduce((x, y) => x + y, 0) || 1;
    if (a.agrup) {
      const soma = new Map<string, number>();
      a.cands.forEach((c, i) => soma.set(c.ag!, (soma.get(c.ag!) ?? 0) + a.nac.v[i]));
      return a.agrup.map((g) => ({ n: g.n, cor: corFrenteAR(a.eleicao, g.n) ?? g.cor, p: (soma.get(g.k) ?? 0) / pos })).sort((x, y) => y.p - x.p).slice(0, 2);
    }
    return a.cands.slice(0, 2).map((c, i) => ({ n: c.n.split(' ').slice(-1)[0], cor: corFrenteAR(a.eleicao, c.s) ?? c.cor ?? '#888', p: a.nac.v[i] / pos }));
  } catch { return null; }
}

/** Estados Unidos: democrata e republicano de cada ano, com os delegados, lidos no build */
function resumoUS(ano: number) {
  try {
    const a = JSON.parse(readFileSync(join(process.cwd(), 'public/data/us/presidente', `${ano}.json`), 'utf8')) as ArquivoUS;
    const t = a.nac[0] || 1;
    // os dois com mais delegados (antes de 2008 pode haver um terceiro, como Wallace em 1968 ou Roosevelt em 1912)
    return a.cands.map((c, i) => ({
      n: c.n.split(' ').slice(-1)[0].replace(')', ''), cor: c.k === 'D' ? COR_D : c.k === 'R' ? COR_R : c.cor ?? '#8e8e8e',
      p: (a.nac[i + 1] ?? 0) / t, d: a.deleg[c.k] ?? 0,
    })).sort((x, y) => y.d - x.d || y.p - x.p).slice(0, 2);
  } catch { return null; }
}

/** Portugal: os dois primeiros (votos e, nas legislativas, deputados), lidos no build */
function resumoPT(tipo: string, arq: string) {
  try {
    const a = JSON.parse(readFileSync(join(process.cwd(), 'public/data/pt', tipo, `${arq}.json`), 'utf8')) as ArquivoPT;
    const t = a.nac.vot || 1;
    return a.partidos.map((p, i) => ({ n: tipo === 'ar' ? p.s : p.n, cor: p.cor ?? '#888', p: a.nac.v[i] / t, m: a.nac.m?.[i] }))
      .sort((x, y) => y.p - x.p).slice(0, 2);
  } catch { return null; }
}

/** México: os dois primeiros colocados, lidos no build */
function resumoMX(ano: number) {
  try {
    const a = JSON.parse(readFileSync(join(process.cwd(), 'public/data/mx/presidente', `${ano}.json`), 'utf8')) as ArquivoMX;
    const t = a.nac[1] || 1;
    return a.cands.map((c, i) => ({ n: c.n, cor: c.cor ?? '#888', p: a.nac[4 + i] / t })).sort((x, y) => y.p - x.p).slice(0, 2);
  } catch { return null; }
}

/** Chile, Peru, Uruguai e França: os dois primeiros (sobre os válidos), lidos no build */
function resumoSimples(p: PaisSimples, slug: string) {
  try {
    const a = JSON.parse(readFileSync(join(process.cwd(), 'public/data', p.pasta, p.eleicoes.find((e) => e.slug === slug)?.cargo ?? 'presidente', `${slug}.json`), 'utf8')) as ArquivoSimples;
    const val = a.nac.slice(4).reduce((x, y) => x + y, 0) || 1;
    return a.cands.map((c, i) => ({ n: c.n, cor: c.cor ?? '#888', p: a.nac[4 + i] / val })).sort((x, y) => y.p - x.p).slice(0, 2);
  } catch { return null; }
}

function abaSimples(p: PaisSimples, intro: string) {
  return {
    id: p.id, rotulo: p.nome, bandeira: p.bandeira, conteudo: (
      <>
        <p className="anos-pais-intro">{intro}</p>
        <ul className="anos-lista">
          {p.eleicoes.map((e) => {
            const r = resumoSimples(p, e.slug);
            const corpo = (
              <>
                <span className="ano-num num">{e.ano}</span>
                <span className="ano-titulo">{cargoDe(p, e).titulo.replace(/ \(.*\)$/, '')}{e.turno === 2 ? ' (2º turno)' : ''}</span>
                <span className="ano-meta">
                  {e.data}
                  {r ? <> · {r.map((x, i) => <span key={x.n}>{i ? ', ' : ''}<i className="ano-cor" style={{ background: x.cor }} />{x.n} {(x.p * 100).toFixed(1).replace('.', ',')}%</span>)}</> : null}
                </span>
                <span className="ano-selo">{r ? 'Ver o mapa' : 'Em breve'}</span>
              </>
            );
            return (
              <li key={e.slug} className="ano" data-disponivel={!!r}>
                {r ? <Link href={`/${p.id}/${e.slug}`} className="ano-cartao">{corpo}</Link> : <div className="ano-cartao" aria-disabled="true">{corpo}</div>}
              </li>
            );
          })}
        </ul>
      </>
    ),
  };
}

const corDe = (sigla: string) =>
  paleta.partidos.find((p) => p.sigla.toUpperCase() === sigla.toUpperCase() || (sigla === 'PODE' && p.sigla === 'PODE'))?.principal['50'] ?? '#888';

const CARGOS = [
  {
    slug: 'presidente',
    nome: 'Presidente',
    regra: 'Maioria absoluta dos votos válidos. Se ninguém passar de 50%, os dois mais votados disputam o 2º turno.',
    mandato: '4 anos',
    vagas: '1 vaga, eleita pelo país inteiro',
  },
  {
    slug: 'governador',
    nome: 'Governador',
    regra: 'Mesma regra do Presidente, dentro de cada estado e do Distrito Federal.',
    mandato: '4 anos',
    vagas: '27 vagas, uma por estado e DF',
  },
  {
    slug: 'senador',
    nome: 'Senador',
    regra: 'Vencem os mais votados, sem 2º turno. Em 2026 cada eleitor votou em dois nomes, porque o Senado renovou dois terços.',
    mandato: '8 anos',
    vagas: '54 vagas, duas por estado e DF',
  },
  {
    slug: 'deputado-federal',
    nome: 'Deputado Federal',
    regra: 'Sistema proporcional: as cadeiras vão primeiro para partidos e federações, conforme os votos de todos os seus candidatos e de legenda; depois, para os mais votados de cada lista.',
    mandato: '4 anos',
    vagas: '513 vagas, divididas entre os estados',
  },
  {
    slug: 'deputado-estadual',
    nome: 'Deputado Estadual',
    regra: 'Mesmo sistema proporcional, para as Assembleias Legislativas. No DF o cargo se chama Deputado Distrital.',
    mandato: '4 anos',
    vagas: '1.059 vagas nas 27 assembleias',
  },
];

export default function Inicio() {
  const n = numeros();
  const [v, d] = n.segundo;
  const faixas = paleta.partidos.find((p) => p.sigla === v.partido)?.principal ?? {};
  return (
    <div className="inicio">
      <header className="inicio-topo">
        <Link href="/" className="marca" aria-label="Sigoli.TSE, página inicial">
          <b>Sigoli</b><span>.TSE</span>
        </Link>
        <nav aria-label="Principal">
          <a href="#como-funciona">Como funciona</a>
          <a href="#como-ler">Como ler o mapa</a>
          <a href="#outros-anos">Outros anos</a>
          {FORMULARIO_MELHORIAS ? <a href="#melhorias">Melhorias</a> : null}
          <Link href="/simulador">Suposição</Link>
          <Link href="/diagrama">Diagrama</Link>
          <Link href="/2026/br/presidente?t=2" className="botao">Abrir o mapa</Link>
          <Idioma classe="no-topo" />
        </nav>
      </header>

      <main>
        <section className="abertura">
          <div className="abertura-texto">
            <p className="abertura-data">Eleições gerais de 4 e 25 de outubro de 2026</p>
            <h1>O voto de cada município do Brasil, num mapa só.</h1>
            <p className="abertura-lead">
              Resultados oficiais do TSE para Presidente, Governador, Senador e Deputados, dos {votos(n.municipios)} municípios
              até cada zona eleitoral e bairro.
            </p>
            <div className="acoes">
              <Link href="/2026/br/presidente?t=2" className="botao grande">Ver o mapa do 2º turno</Link>
              <Link href="/2026/br/governador" className="link-secundario">Governadores eleitos</Link>
              <Link href="/simulador" className="link-secundario">Suposição eleitoral</Link>
              <Link href="/colegio" className="link-secundario">Eleições indiretas (1964–1985)</Link>
            </div>
          </div>
          <figure className="abertura-mapa">
            <Image
              src="/mapa-2turno.webp"
              alt={`Mapa do Brasil por município no 2º turno para Presidente: em vermelho onde ${titulo(v.nome)} venceu, em azul onde ${titulo(d.nome)} venceu.`}
              width={1100}
              height={951}
              priority
            />
            <figcaption>
              Presidente, 2º turno. Cada município na cor de quem venceu ali; quanto mais escuro, maior a vantagem.
            </figcaption>
          </figure>
        </section>

        <section className="resultado" aria-labelledby="t-resultado">
          <h2 id="t-resultado">O resultado de 2026</h2>
          <div className="placar">
            {[v, d].map((c) => (
              <div key={c.id} className="placar-lado" style={{ '--cor': corDe(c.partido) } as React.CSSProperties}>
                <span className="placar-num num">{c.n}</span>
                <div>
                  <p className="placar-nome">{titulo(c.nome)} <span>({c.partido})</span></p>
                  <p className="placar-pct num">{pct(c.pct, 2)}</p>
                  <p className="placar-votos">
                    {votos(c.votos)} votos, venceu em {votos(n.vencedoresMun.get(c.nome) ?? 0)} municípios
                  </p>
                </div>
              </div>
            ))}
            <div className="placar-barra" aria-hidden>
              <i style={{ width: `${v.pct * 100}%`, background: corDe(v.partido) }} />
              <i style={{ width: `${d.pct * 100}%`, background: corDe(d.partido) }} />
            </div>
          </div>
          <dl className="fatos">
            <div><dt>Eleitorado</dt><dd className="num">{votos(n.eleitorado)}</dd></div>
            <div><dt>Comparecimento no 2º turno</dt><dd className="num">{pct(n.comparecimento2)}</dd></div>
            <div><dt>Governadores eleitos no 1º turno</dt><dd className="num">{n.governadores1t} de 27</dd></div>
            <div><dt>Estados com 2º turno para governador</dt><dd className="num">{n.ufs2t}</dd></div>
          </dl>

          <h3>Nova Câmara dos Deputados</h3>
          <div className="camara" role="img" aria-label={`Composição da Câmara: ${n.camara.map(([p, q]) => `${p} ${q}`).join(', ')}`}>
            {n.camara.map(([p, q]) => (
              <i key={p} style={{ flexGrow: q, background: corDe(p) }} title={`${p}: ${q}`} />
            ))}
          </div>
          <ul className="camara-legenda">
            {n.camara.slice(0, 10).map(([p, q]) => (
              <li key={p}><i style={{ background: corDe(p) }} />{p} <b className="num">{q}</b></li>
            ))}
            <li className="mudo">e mais {n.camara.length - 10} partidos</li>
          </ul>
        </section>

        <section id="como-funciona" className="funciona" aria-labelledby="t-funciona">
          <h2 id="t-funciona">Como funciona a eleição</h2>
          <p className="intro">
            Em outubro de 2026 o Brasil escolheu, de uma vez, cinco cargos. O voto é obrigatório entre 18 e 70 anos e
            facultativo aos 16 e 17, acima dos 70 e para quem não sabe ler. Brancos e nulos não entram na conta: os percentuais
            oficiais são calculados sobre os votos válidos.
          </p>
          <ol className="cargos">
            {CARGOS.map((c) => (
              <li key={c.slug}>
                <h3>{c.nome}</h3>
                <p>{c.regra}</p>
                <p className="cargo-meta">{c.vagas}, mandato de {c.mandato}</p>
                <Link href={`/2026/br/${c.slug}`}>Ver no mapa</Link>
              </li>
            ))}
          </ol>
        </section>

        <section id="como-ler" className="ler" aria-labelledby="t-ler">
          <h2 id="t-ler">Como ler o mapa</h2>
          <div className="ler-grade">
            <div>
              <h3>A cor é de quem venceu</h3>
              <p>
                Cada partido tem uma cor fixa. Nos cargos de deputado, a cor é do partido mais votado no lugar, somando
                candidatos e votos de legenda.
              </p>
            </div>
            <div>
              <h3>O tom é o tamanho da vitória</h3>
              <div className="escala-inicio" aria-hidden>
                {['10', '20', '30', '40', '50', '60', '70', '80', '90', '100'].map((k) => <i key={k} style={{ background: (faixas as Record<string, string>)[k] }} />)}
              </div>
              <p className="escala-rotulos-inicio"><span>10%</span><span>50%</span><span>100%</span></p>
              <p>Tom claro é disputa apertada; tom escuro, vitória larga.</p>
            </div>
            <div>
              <h3>Clique para aprofundar</h3>
              <p>
                Clique num nome para ver onde ele foi mais votado. Clique num município para abrir o resultado dele. Troque o
                nível para zonas eleitorais ou para os bairros de uma cidade.
              </p>
            </div>
          </div>
          <Link href="/2026/br/presidente" className="botao grande">Abrir o mapa</Link>
        </section>

        <section id="outros-anos" className="anos" aria-labelledby="t-anos">
          <h2 id="t-anos">Outras eleições</h2>
          <p className="intro">
            O mesmo mapa, município por município, para as eleições anteriores do Brasil e, agora, de outros países. Os anos
            chegam aos poucos, com os dados oficiais de cada um.
          </p>
          <AbasPaises abas={[
            { id: 'brasil', rotulo: 'Brasil', bandeira: '🇧🇷', conteudo: (
          <ul className="anos-lista">
            {ELEICOES.map((e) => (
              <li key={e.ano} className="ano" data-disponivel={e.disponivel}>
                {e.disponivel && e.rota ? (
                  <Link href={e.rota} className="ano-cartao">
                    <span className="ano-num num">{e.ano}</span>
                    <span className="ano-titulo">{e.titulo}</span>
                    <span className="ano-meta">{e.datas} · {e.cargos}</span>
                    <span className="ano-selo">Ver o mapa</span>
                  </Link>
                ) : (
                  <div className="ano-cartao" aria-disabled="true">
                    <span className="ano-num num">{e.ano}</span>
                    <span className="ano-titulo">{e.titulo}</span>
                    <span className="ano-meta">{e.datas} · {e.cargos}</span>
                    <span className="ano-selo">Em breve</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
            ) },
            { id: 'espanha', rotulo: 'Espanha', bandeira: '🇪🇸', conteudo: (
              <>
                <p className="anos-pais-intro">
                  Eleições gerais para o Congreso de los Diputados (350 cadeiras), município por município e província por
                  província, com os dados do Ministerio del Interior. Em 2000, 2004 e de 2011 a 2019 também por seção censal (mesa a mesa,
                  no país inteiro ou numa província): botão &ldquo;Seções censais&rdquo; em &ldquo;Ver por&rdquo;.
                </p>
                <ul className="anos-lista">
                  {ELEICOES_ES.map((e) => {
                    const r = e.disponivel ? resumoES(e.slug) : null;
                    const corpo = (
                      <>
                        <span className="ano-num num">{e.rotulo.replace(/ \(.*\)$/, '')}</span>
                        <span className="ano-titulo">Congreso{e.rotulo.includes('(') ? ` · ${e.rotulo.match(/\((.*)\)/)![1]}` : ''}{e.provisorio ? ' · provisório' : ''}{e.secoes ? ' · por seção' : ''}</span>
                        <span className="ano-meta">
                          {e.data}
                          {r ? <> · {r.map((x, i) => <span key={x.s}>{i ? ', ' : ''}<i className="ano-cor" style={{ background: x.cor }} />{x.s} {x.e}</span>)}</> : null}
                        </span>
                        <span className="ano-selo">{e.disponivel && r ? 'Ver o mapa' : 'Em breve'}</span>
                      </>
                    );
                    return (
                      <li key={e.slug} className="ano" data-disponivel={e.disponivel && !!r}>
                        {e.disponivel && r ? <Link href={`/espanha/${e.slug}`} className="ano-cartao">{corpo}</Link> : <div className="ano-cartao" aria-disabled="true">{corpo}</div>}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) },
            { id: 'argentina', rotulo: 'Argentina', bandeira: '🇦🇷', conteudo: (
              <>
                <p className="anos-pais-intro">
                  Eleições presidenciais de 1922 a 2023, departamento por departamento: 1º turno, 2º turno (ballotage) e as
                  PASO (primárias abertas), com os dados reunidos pelo projeto 257arg.
                </p>
                <ul className="anos-lista">
                  {ELEICOES_AR.map((e) => {
                    const r = resumoAR(e.slug);
                    const corpo = (
                      <>
                        <span className="ano-num num">{e.ano}</span>
                        <span className="ano-titulo">{e.tipo === 'paso' ? 'PASO presidenciais' : e.tipo === 'segundo' ? 'Presidente · 2º turno' : e.ano === 1973 ? `Presidente · ${e.aba.toLowerCase()}` : 'Presidente'}</span>
                        <span className="ano-meta">
                          {e.data}
                          {r ? <> · {r.map((x, i) => <span key={x.n}>{i ? ', ' : ''}<i className="ano-cor" style={{ background: x.cor }} />{x.n} {(x.p * 100).toFixed(1).replace('.', ',')}%</span>)}</> : null}
                        </span>
                        <span className="ano-selo">{r ? 'Ver o mapa' : 'Em breve'}</span>
                      </>
                    );
                    return (
                      <li key={e.slug} className="ano" data-disponivel={!!r}>
                        {r ? <Link href={`/argentina/${e.slug}`} className="ano-cartao">{corpo}</Link> : <div className="ano-cartao" aria-disabled="true">{corpo}</div>}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) },
            { id: 'eua', rotulo: 'Estados Unidos', bandeira: '🇺🇸', conteudo: (
              <>
                <p className="anos-pais-intro">
                  Eleições presidenciais de 1824 a 2024, com os delegados do colégio eleitoral: de 2008 em diante por estado, condado
                  e distrito de votação (Voting and Election Science Team, Universidade da Flórida, e Dave&apos;s Redistricting); de 1824
                  a 2004 por estado e condado, das páginas de cada eleição na Wikipedia.
                </p>
                <ul className="anos-lista">
                  {ANOS_US.map((ano) => {
                    const r = resumoUS(ano);
                    const corpo = (
                      <>
                        <span className="ano-num num">{ano}</span>
                        <span className="ano-titulo">Presidente</span>
                        <span className="ano-meta">
                          {DATAS_US[ano]}
                          {r ? <> · {r.map((x, i) => <span key={x.n}>{i ? ', ' : ''}<i className="ano-cor" style={{ background: x.cor }} />{x.n} {x.d} delegados ({(x.p * 100).toFixed(1).replace('.', ',')}%)</span>)}</> : null}
                        </span>
                        <span className="ano-selo">{r ? 'Ver o mapa' : 'Em breve'}</span>
                      </>
                    );
                    return (
                      <li key={ano} className="ano" data-disponivel={!!r}>
                        {r ? <Link href={`/eua/${ano}`} className="ano-cartao">{corpo}</Link> : <div className="ano-cartao" aria-disabled="true">{corpo}</div>}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) },
            { id: 'portugal', rotulo: 'Portugal', bandeira: '🇵🇹', conteudo: (
              <>
                <p className="anos-pais-intro">
                  Presidenciais de 1976 a 2026 e legislativas de 1975 a 2025 por círculo, concelho e freguesia, todas na
                  divisão atual. Dados da Administração Eleitoral (SGMAI) e da CAOP (Direção-Geral do Território).
                </p>
                <ul className="anos-lista">
                  {ELEICOES_PT.map((e) => {
                    const r = resumoPT(e.tipo, e.arq);
                    const corpo = (
                      <>
                        <span className="ano-num num">{e.ano}</span>
                        <span className="ano-titulo">{e.tipo === 'pr' ? `Presidenciais${e.aba ? ` (${e.aba})` : ''}` : e.ano === 1975 ? 'Constituinte' : 'Legislativas'}</span>
                        <span className="ano-meta">
                          {e.data}
                          {r ? <> · {r.map((x, i) => <span key={x.n}>{i ? ', ' : ''}<i className="ano-cor" style={{ background: x.cor }} />{x.n} {(x.p * 100).toFixed(1).replace('.', ',')}%{x.m ? ` (${x.m})` : ''}</span>)}</> : null}
                        </span>
                        <span className="ano-selo">{r ? 'Ver o mapa' : 'Em breve'}</span>
                      </>
                    );
                    return (
                      <li key={e.slug} className="ano" data-disponivel={!!r}>
                        {r ? <Link href={`/portugal/${e.slug}`} className="ano-cartao">{corpo}</Link> : <div className="ano-cartao" aria-disabled="true">{corpo}</div>}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) },
            { id: 'mexico', rotulo: 'México', bandeira: '🇲🇽', conteudo: (
              <>
                <p className="anos-pais-intro">
                  Eleições presidenciais de 1994 a 2024 por estado, município e seção eleitoral (cómputos do INE, antes IFE,
                  reunidos por Eric Magar, ITAM) e de 1920 a 1988 por estado, das tabelas da Wikipedia.
                </p>
                <ul className="anos-lista">
                  {ANOS_MX.map((ano) => {
                    const r = resumoMX(ano);
                    const corpo = (
                      <>
                        <span className="ano-num num">{ano}</span>
                        <span className="ano-titulo">Presidente</span>
                        <span className="ano-meta">
                          {DATAS_MX[ano]}
                          {r ? <> · {r.map((x, i) => <span key={x.n}>{i ? ', ' : ''}<i className="ano-cor" style={{ background: x.cor }} />{x.n} {(x.p * 100).toFixed(1).replace('.', ',')}%</span>)}</> : null}
                        </span>
                        <span className="ano-selo">{r ? 'Ver o mapa' : 'Em breve'}</span>
                      </>
                    );
                    return (
                      <li key={ano} className="ano" data-disponivel={!!r}>
                        {r ? <Link href={`/mexico/${ano}`} className="ano-cartao">{corpo}</Link> : <div className="ano-cartao" aria-disabled="true">{corpo}</div>}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) },
            abaSimples(PAIS_CHILE, 'Eleições presidenciais de 1938 a 2025: por província de 1938 a 1970 e, de 1989 em diante, 1º e 2º turnos por região e comuna. Dados da SERVEL e, até 1970, da Wikipedia.'),
            ...(PAIS_PERU.eleicoes.length ? [abaSimples(PAIS_PERU, 'Eleições presidenciais de 1931 a 2026 por departamento e, em 2021 e 2026, por província e distrito. Dados da Base de Datos do Infogob (JNE).')] : []),
            abaSimples(PAIS_URUGUAI, 'Eleições presidenciais de 1984 a 2024 por departamento e, desde 2014, por série eleitoral, com os dados abertos da Corte Electoral (antes de 2014, tabelas da Wikipedia).'),
            abaSimples(PAIS_FRANCA, 'Presidenciais de 1965 a 2022 por departamento, por comuna (35 mil comunas, desde 1993) e por bureau de vote, com os resultados do Ministère de l\'Intérieur.'),
            abaSimples(PAIS_COLOMBIA, 'Eleições presidenciais de 1958 a 2026 por município (Registraduría: CEDAE, escrutínio mesa a mesa publicado pela MOE e, em 2026, a pré-contagem; o 2º turno de 2022 só por departamento, Wikipedia).'),
            abaSimples(PAIS_BOLIVIA, 'Eleições presidenciais de 1979 a 2025 por departamento, província, município e recinto (Órgano Electoral Plurinacional).'),
            abaSimples(PAIS_PARAGUAI, 'Presidente de 1998 a 2023 por departamento e distrito, com os dados abertos do TSJE.'),
            abaSimples(PAIS_COSTARICA, 'Presidente de 1953 a 2026, por província, cantão e distrito desde 2002 (Tribunal Supremo de Elecciones).'),
            abaSimples(PAIS_ALEMANHA, 'Bundestag de 1949 a 2025 (2º voto): por estado até 1976 e por município de 1980 em diante (GERDA, com os dados da Bundeswahlleiterin).'),
            abaSimples(PAIS_JAPAO, 'Câmara dos Representantes de 2009 a 2026 (voto proporcional e distritos) por prefeitura e, em 2024 e 2026, por município, com as tabelas do Ministério do Interior (総務省).'),
            abaSimples(PAIS_ISRAEL, 'Knesset de 2003 a 2022 por distrito e autoridade local, com os resultados por urna da Comissão Central de Eleições.'),
            abaSimples(PAIS_RUSSIA, 'Presidente de 1996 a 2024 por região e, desde 2000, por distrito municipal e seção eleitoral, com os protocolos da CIK raspados por Shpilkin e Shukshin e as coordenadas da SAGE.'),
            abaSimples(PAIS_REINOUNIDO, 'Eleições gerais para a Câmara dos Comuns de 2010 a 2024 por circunscrição, e a estimativa de 2019 nas circunscrições de 2024, com os resultados da Câmara dos Comuns.'),
          ]} />
        </section>

        <Melhorias />
      </main>

      <section className="autor" aria-labelledby="t-autor">
        <img src="/autor.webp" alt="Matheus Sigoli" width={160} height={160} className="autor-foto" loading="lazy" />
        <div>
          <p className="autor-rotulo">Quem fez</p>
          <h2 id="t-autor">Matheus Sigoli</h2>
          <p>
            O Sigoli.TSE é um projeto independente de Matheus Sigoli: os resultados oficiais do TSE em mapas, do Brasil inteiro até o
            local de votação. O código está aberto no GitHub.
          </p>
          <a href="https://github.com/matheus-sigoli/Sigoli-TSE" target="_blank" rel="noreferrer" className="link-secundario">
            Ver o projeto no GitHub
          </a>
          <p>O site não tem anúncios: se ele te ajudou, apoie com uma doação por PIX, de qualquer valor.</p>
          <BotaoApoie className="apoie apoie-inicio" />
        </div>
      </section>

      <footer className="inicio-rodape">
        <p>
          Dados: <a href="https://resultados.tse.jus.br" target="_blank" rel="noreferrer">TSE, resultados oficiais</a> e{' '}
          <a href="https://dadosabertos.tse.jus.br" target="_blank" rel="noreferrer">Portal de Dados Abertos do TSE</a>. Malha municipal:
          IBGE 2025. Projeto independente, sem vínculo com o TSE.
        </p>
      </footer>
    </div>
  );
}
