'use client';
/**
 * Supositório eleitoral (ADR 0044): o cenário à esquerda (eleição de partida, candidatos — os da eleição, políticos reais
 * ou próprios incluídos à mão —, ajustes por região, coligações),
 * o mapa no meio pintando os municípios conforme a apuração avança, e o placar à direita. Motor em lib/simulador.ts.
 */
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alcas, useLarguras } from './Colunas';
import Carregando from './Carregando';
import { atribuirCores, corDaFaixa, gerarFaixas, NEUTRO, SEM_DADOS, textoSobre, type Faixas } from '@/lib/cores';
import { buscar, buscarMalha, urlResultado, useArquivo, type Malha } from '@/lib/dados';
import { nomeAbrangencia, type ArquivoResultado, type Municipio } from '@/lib/dominio';
import { ELEICOES, soEstados, temCargo } from '@/lib/anos';
import { pct, titulo, votos } from '@/lib/formato';
import { ufDoIbge } from '@/lib/resultados';
import paleta from '@config/paleta-partidos.json';
import {
  GRANDES_REGIOES, UFS_SIGLA, apuradoAte, cenarioParaTexto, parteApurada, projetar, textoParaCenario,
  type AjusteSim, type Cenario, type RetiradaSim, type UnidadeSim,
} from '@/lib/simulador';

const Mapa = dynamic(() => import('./Mapa'), { ssr: false, loading: () => <div className="mapa-canvas" /> });

const ANOS_REAIS = ELEICOES.filter((e) => e.disponivel && temCargo(e.ano, 'presidente') && !soEstados(e.ano) && e.ano >= 1989).map((e) => e.ano).sort((a, b) => b - a);
const VELOCIDADES: [number, string][] = [[20, '20 segundos'], [60, '1 minuto'], [180, '3 minutos'], [600, '10 minutos']];
/** partidos pré-definidos (sigla, número e cor da paleta do site): os atuais primeiro, depois os extintos */
const PARTIDOS = (paleta.partidos as { sigla: string; numero: number | null; nome: string; principal: Record<string, string> }[])
  .filter((x) => x.numero !== null).map((x) => ({ sigla: x.sigla, numero: x.numero as number, nome: x.nome, cor: x.principal['50'] }));
const ATUAIS = 30;

const CENARIO_ZERO: Cenario = {
  modo: 'zero', ano: 2022, turno: 1,
  cands: [{ nome: 'Candidata A', partido: 'A', cor: '#c0392b' }, { nome: 'Candidato B', partido: 'B', cor: '#2a63c9' }, { nome: 'Candidata C', partido: 'C', cor: '#e6a700' }],
  base: [42, 40, 18], ajustes: [], retiradas: [], ruido: 0.35, semente: 7, comparecimento: 79, invalidos: 4,
};
const cenarioReal = (ano: number, turno: 1 | 2): Cenario => ({ ...CENARIO_ZERO, modo: 'real', ano, turno, cands: [], base: [], ajustes: [], retiradas: [] });

/** unidades a partir de um arquivo de Presidente (Brasil por município, com o exterior) */
const unidadesDe = (a: ArquivoResultado): UnidadeSim[] => Object.entries(a.mun).map(([id, r]) => ({
  id, uf: /^\d{7}$/.test(id) ? ufDoIbge(id) : 'zz', eleitorado: r.t[0], comparecimento: r.t[1], validos: r.t[3], votos: r.c.slice(0, a.cands.length),
}));

export default function Simulador() {
  const [cen, setCen] = useState<Cenario>(() => cenarioReal(ANOS_REAIS[0] ?? 2022, 1));
  // cenário compartilhado (#c=...)
  useEffect(() => {
    const m = window.location.hash.match(/^#c=(.+)$/);
    const c = m ? textoParaCenario(m[1]) : null;
    if (c) setCen(c);
  }, []);
  const mudar = useCallback((f: (c: Cenario) => Cenario) => setCen((c) => f(c)), []);

  // ---- dados de partida
  const anoBase = cen.modo === 'real' ? cen.ano : 2022;
  const turnoBase = cen.modo === 'real' ? cen.turno : 1;
  const arq = useArquivo(() => buscar<ArquivoResultado>(urlResultado(anoBase, 'presidente', turnoBase, 'br')), `sim:${anoBase}:${turnoBase}`);
  // do zero: o país inteiro (Presidente) ou um estado (Governador)
  const ambito = cen.modo === 'zero' && cen.ambito && cen.ambito !== 'br' ? cen.ambito : 'br';
  const malha = useArquivo<Malha>(() => buscarMalha(ambito, cen.modo === 'real' ? anoBase : 2026), `sim-malha:${ambito}:${cen.modo === 'real' ? anoBase : 2026}`);
  const municipios = useArquivo(() => buscar<Municipio[]>(`/data/${anoBase}/municipios.json`), `sim-mun:${anoBase}`);
  const a = arq.dados && !(arq.dados as { resumo?: boolean }).resumo ? arq.dados : null;
  // eleição real: os candidatos vêm do arquivo (o cenário guarda só os ajustes)
  useEffect(() => {
    if (cen.modo !== 'real' || !a) return;
    const cs = a.cands.map((c) => ({ nome: titulo(c.nome), partido: c.partido }));
    setCen((c) => {
      if (c.modo !== 'real') return c;
      const reais = c.cands.filter((x) => !x.incluido);
      const inc = c.cands.filter((x) => x.incluido);
      return reais.length !== cs.length || reais.some((x, i) => x.nome !== cs[i].nome) ? { ...c, cands: [...cs, ...inc], ajustes: [], retiradas: [] } : c;
    });
  }, [a, cen.modo]);
  const unidades = useMemo(() => (a ? unidadesDe(a).filter((u) => ambito === 'br' || u.uf === ambito) : []), [a, ambito]);
  const n = cen.cands.length;

  // ---- projeção e apuração
  const proj = useMemo(() => (unidades.length && n ? projetar(cen, unidades) : null), [cen, unidades, n]);
  const [t, setT] = useState(1);
  const [rodando, setRodando] = useState(false);
  const [duracao, setDuracao] = useState(60);
  const inicio = useRef<{ t0: number; ref: number } | null>(null);
  useEffect(() => {
    if (!rodando) return;
    let quadro = 0, ultimo = 0;
    const passo = (agora: number) => {
      if (!inicio.current) inicio.current = { t0: agora, ref: t };
      const novo = Math.min(1, inicio.current.ref + (agora - inicio.current.t0) / (duracao * 1000));
      if (agora - ultimo > 180 || novo >= 1) { setT(novo); ultimo = agora; }
      if (novo >= 1) { setRodando(false); return; }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(quadro); inicio.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rodando, duracao]);
  // mudou o cenário: mostra o resultado final (a apuração recomeça quando pedir)
  useEffect(() => { setRodando(false); setT(1); }, [cen]);
  const apurado = useMemo(() => (proj ? apuradoAte(proj, t, n) : null), [proj, t, n]);
  const final = useMemo(() => (proj ? apuradoAte(proj, 1, n) : null), [proj, n]);

  // ---- cores
  const faixas: Faixas[] = useMemo(() => {
    if (!n) return [];
    const auto = atribuirCores(cen.cands.map((c) => c.partido || c.nome));
    return cen.cands.map((c, i) => (c.cor ? gerarFaixas(c.cor) : auto[i]));
  }, [cen.cands, n]);
  const idxUnidade = useMemo(() => new Map(unidades.map((u, k) => [u.id, k])), [unidades]);
  const coresMapa = useMemo(() => {
    const m = malha.dados;
    if (!m || !proj || !faixas.length) return null;
    const r = new Map<string, string>();
    for (const f of m.municipios.features) {
      const fid = String(f.id);
      const ibge = String((f.properties as { id?: string } | null)?.id ?? f.id);
      const k = idxUnidade.get(ibge);
      if (k === undefined) { r.set(fid, SEM_DADOS); continue; }
      const q = parteApurada(proj, k, t);
      if (q <= 0) { r.set(fid, NEUTRO['10']); continue; }
      const v = proj.votos[k];
      let iv = 0; for (let i = 1; i < n; i++) if (v[i] > v[iv]) iv = i;
      const val = proj.validos[k] || 1;
      r.set(fid, corDaFaixa(faixas[iv], v[iv] / val));
    }
    return r;
  }, [malha.dados, proj, faixas, idxUnidade, t, n]);
  const nomes = useMemo(() => new Map((municipios.dados ?? []).map((m) => [m.ibge, `${titulo(m.nome)} (${m.uf.toUpperCase()})`])), [municipios.dados]);
  const descrever = useCallback((fid: string) => {
    const f = malha.dados?.municipios.features.find((x) => String(x.id) === fid);
    const ibge = String((f?.properties as { id?: string } | null)?.id ?? fid);
    const k = idxUnidade.get(ibge);
    const nome = nomes.get(ibge) ?? ibge;
    if (k === undefined || !proj) return { titulo: nome, linha: 'Sem dado' };
    const q = parteApurada(proj, k, t);
    if (q <= 0) return { titulo: nome, linha: 'Ainda não apurado' };
    const v = proj.votos[k];
    let iv = 0; for (let i = 1; i < n; i++) if (v[i] > v[iv]) iv = i;
    return { titulo: nome, linha: `${cen.cands[iv]?.nome}: ${pct(v[iv] / (proj.validos[k] || 1), 1)}${q < 1 ? ` · ${pct(q, 0)} das urnas` : ''}` };
  }, [malha.dados, idxUnidade, nomes, proj, t, n, cen.cands]);

  // ---- compartilhar
  const [copiado, setCopiado] = useState(false);
  const compartilhar = useCallback(() => {
    const url = `${window.location.origin}${window.location.pathname}#c=${cenarioParaTexto(cen)}`;
    window.history.replaceState(null, '', url);
    navigator.clipboard?.writeText(url).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); }, () => {});
  }, [cen]);

  const { larguras, mudar: mudarLargura } = useLarguras();
  const ids = { modo: useId(), ano: useId(), vel: useId() };
  const carregando = arq.carregando || malha.carregando;
  const erroArq = arq.erro || (arq.dados && !a) ? `Presidente ${anoBase}${turnoBase === 2 ? ', 2º turno,' : ''} não tem o resultado por município no site.` : null;

  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros simulador" aria-label="Cenário">
        <div className="bloco-marca">
          <Link href="/" className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <p className="marca-sub">Supositório eleitoral · {ambito === 'br' ? 'Presidente' : `Governador · ${nomeAbrangencia(ambito)}`}, município a município</p>
        </div>

        <div className="campo">
          <span className="campo-rotulo" id={ids.modo}>Ponto de partida</span>
          <div className="segmentado nivel" role="group" aria-labelledby={ids.modo}>
            <button type="button" aria-pressed={cen.modo === 'real'} onClick={() => setCen(cenarioReal(ANOS_REAIS[0] ?? 2022, 1))}>Eleição real</button>
            <button type="button" aria-pressed={cen.modo === 'zero'} onClick={() => setCen(CENARIO_ZERO)}>Do zero</button>
          </div>
        </div>

        {cen.modo === 'real' ? (
          <div className="campo">
            <label className="campo-rotulo" htmlFor={ids.ano}>Eleição</label>
            <select id={ids.ano} className="select" value={cen.ano} onChange={(e) => { const x = Number(e.target.value); setCen((c) => ({ ...cenarioReal(x, c.turno), cands: c.cands.filter((k) => k.incluido) })); }}>
              {ANOS_REAIS.map((x) => <option key={x} value={x}>Presidente {x}</option>)}
            </select>
            <div className="segmentado nivel" role="group" aria-label="Turno" style={{ marginTop: 6 }}>
              <button type="button" aria-pressed={cen.turno === 1} onClick={() => setCen((c) => ({ ...cenarioReal(c.ano, 1), cands: c.cands.filter((k) => k.incluido) }))}>1º turno</button>
              <button type="button" aria-pressed={cen.turno === 2} onClick={() => setCen((c) => ({ ...cenarioReal(c.ano, 2), cands: c.cands.filter((k) => k.incluido) }))}>2º turno</button>
            </div>
            <EditorIncluidos cen={cen} mudar={mudar} />
          </div>
        ) : (
          <EditorCandidatos cen={cen} mudar={mudar} unidades={unidades} />
        )}

        <EditorAjustes cen={cen} mudar={mudar} ambito={ambito} />
        <EditorRetiradas cen={cen} mudar={mudar} />

        <div className="campo">
          <label className="campo-rotulo" htmlFor={ids.vel}>Apuração</label>
          <select id={ids.vel} className="select" value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
            {VELOCIDADES.map(([s, r]) => <option key={s} value={s}>Em {r}</option>)}
          </select>
          <div className="sim-botoes">
            <button type="button" className="botao-pequeno" disabled={!proj} onClick={() => { if (t >= 1) setT(0); setRodando(true); }}>{t >= 1 ? '▶ Apurar' : '▶ Continuar'}</button>
            <button type="button" className="botao-pequeno" disabled={!rodando} onClick={() => setRodando(false)}>⏸ Pausar</button>
            <button type="button" className="botao-pequeno" disabled={!proj} onClick={() => { setRodando(false); setT(1); }}>Resultado final</button>
          </div>
        </div>
        <div className="campo">
          <button type="button" className="botao-pequeno" onClick={compartilhar}>{copiado ? 'Link copiado' : 'Copiar o link deste cenário'}</button>
        </div>
      </aside>

      <main className="mapa" aria-label="Mapa da simulação">
        {malha.dados ? (
          <Mapa
            chave={`sim:${ambito}:${cen.modo === 'real' ? anoBase : 2026}`} malha={malha.dados} cores={coresMapa}
            selecionado={null} destaque={null} mundo={false} aoSelecionar={() => {}} descrever={descrever}
            nomeArquivo={`sigoli-simulacao-${cen.modo}-${anoBase}`}
          />
        ) : null}
        {carregando ? <Carregando texto="Carregando a eleição de partida…" /> : null}
        <p className="creditos-mapa">Supositório: não é resultado oficial · Base: TSE (Presidente {anoBase}{turnoBase === 2 ? ', 2º turno' : ''})</p>
      </main>

      <Placar cen={cen} apurado={apurado} final={final} faixas={faixas} t={t} erro={erroArq} total={unidades.length} />
    </div>
  );
}

type Mudar = (f: (c: Cenario) => Cenario) => void;

/** políticos reais (candidatos a Presidente, Governador e Senador nos arquivos do site), para sugerir nomes */
let politicos: Promise<[string, string, string][]> | null = null;
const buscarPoliticos = () => (politicos ??= buscar<[string, string, string][]>('/data/politicos.json').catch(() => []));

/** eleição real: candidatos incluídos à mão (políticos reais ou próprios), com o % no país e, se quiser, por estado */
function EditorIncluidos({ cen, mudar }: { cen: Cenario; mudar: Mudar }) {
  const [lista, setLista] = useState<[string, string, string][]>([]);
  const idLista = useId();
  useEffect(() => { buscarPoliticos().then(setLista); }, []);
  const porNome = useMemo(() => new Map(lista.map((p) => [p[0].toUpperCase(), p])), [lista]);
  const idx = cen.cands.map((c, i) => [c, i] as const).filter(([c]) => c.incluido);
  const set = (i: number, f: (c: Cenario['cands'][number]) => Cenario['cands'][number]) => mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? f(x) : x)) }));
  const tirar = (i: number) => mudar((x) => ({
    ...x, cands: x.cands.filter((_, k) => k !== i),
    ajustes: x.ajustes.filter((a) => a.cand !== i).map((a) => ({ ...a, cand: a.cand > i ? a.cand - 1 : a.cand })),
    retiradas: x.retiradas.filter((r) => r.cand !== i && r.para !== i).map((r) => ({ ...r, cand: r.cand > i ? r.cand - 1 : r.cand, para: r.para !== null && r.para > i ? r.para - 1 : r.para })),
  }));
  return (
    <div style={{ marginTop: 10 }}>
      <span className="campo-rotulo">Incluir candidatos</span>
      <datalist id={idLista}>{lista.map((p) => <option key={p[0]} value={p[0]}>{`${p[1]} · ${p[2]}`}</option>)}</datalist>
      {idx.map(([c, i]) => (
        <div key={i} className="sim-incluido">
          <div className="sim-linha">
            <input type="color" value={c.cor ?? '#888888'} aria-label={`Cor de ${c.nome}`} onChange={(e) => set(i, (x) => ({ ...x, cor: e.target.value }))} />
            <input className="sim-texto" list={idLista} value={c.nome} aria-label="Nome (político real ou próprio)" placeholder="Nome"
              onChange={(e) => { const v = e.target.value; const p = porNome.get(v.toUpperCase()); set(i, (x) => ({ ...x, nome: v, partido: p && !x.partido ? p[1] : x.partido })); }} />
            <input className="sim-texto sim-curto" value={c.partido} aria-label="Partido" placeholder="Partido" onChange={(e) => set(i, (x) => ({ ...x, partido: e.target.value }))} />
            <input className="sim-num" type="number" min={0} max={95} step={0.5} value={c.incluido!.pct} aria-label="% no país"
              onChange={(e) => set(i, (x) => ({ ...x, incluido: { ...x.incluido!, pct: Number(e.target.value) } }))} />
            <button type="button" className="sim-x" aria-label={`Tirar ${c.nome}`} onClick={() => tirar(i)}>×</button>
          </div>
          {Object.entries(c.incluido!.porUf ?? {}).map(([uf, v]) => (
            <div key={uf} className="sim-linha sim-uf">
              <select className="select sim-sel" value={uf} aria-label="Estado"
                onChange={(e) => set(i, (x) => { const m = { ...x.incluido!.porUf }; const val = m[uf]; delete m[uf]; m[e.target.value] = val; return { ...x, incluido: { ...x.incluido!, porUf: m } }; })}>
                {UFS_SIGLA.map((u) => <option key={u} value={u}>{u.toUpperCase()}</option>)}
              </select>
              <input className="sim-num" type="number" min={0} max={95} step={0.5} value={v} aria-label={`% em ${uf.toUpperCase()}`}
                onChange={(e) => set(i, (x) => ({ ...x, incluido: { ...x.incluido!, porUf: { ...x.incluido!.porUf, [uf]: Number(e.target.value) } } }))} />
              <span className="marca-sub">% neste estado</span>
              <button type="button" className="sim-x" aria-label="Tirar o estado"
                onClick={() => set(i, (x) => { const m = { ...x.incluido!.porUf }; delete m[uf]; return { ...x, incluido: { ...x.incluido!, porUf: m } }; })}>×</button>
            </div>
          ))}
          <button type="button" className="botao-pequeno" onClick={() => set(i, (x) => {
            const livre = UFS_SIGLA.find((u) => !(x.incluido!.porUf ?? {})[u]) ?? 'sp';
            return { ...x, incluido: { ...x.incluido!, porUf: { ...x.incluido!.porUf, [livre]: x.incluido!.pct } } };
          })}>+ % num estado</button>
        </div>
      ))}
      <button type="button" className="botao-pequeno" disabled={cen.cands.length >= 16}
        onClick={() => mudar((c) => ({ ...c, cands: [...c.cands, { nome: '', partido: '', cor: '#6b8e23', incluido: { pct: 10 } }] }))}>+ Incluir candidato</button>
      <p className="marca-sub dica-nivel">Um político real (digite para ver as sugestões) ou um nome seu. O % dele sai dos demais, na proporção que já tinham; o % por estado vale no lugar do nacional naquele estado.</p>
    </div>
  );
}

function EditorCandidatos({ cen, mudar, unidades }: { cen: Cenario; mudar: Mudar; unidades: UnidadeSim[] }) {
  const setCand = (i: number, campo: 'nome' | 'partido' | 'cor', v: string) => mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? { ...x, [campo]: v } : x)) }));
  // partido pré-definido: sigla e cor da paleta do site (o número aparece na lista)
  const escolherPartido = (i: number, sigla: string) => {
    const p = PARTIDOS.find((x) => x.sigla === sigla);
    mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? { ...x, partido: sigla, ...(p ? { cor: p.cor } : {}) } : x)) }));
  };
  const idLista = useId();
  const soma = cen.base.reduce((x, y) => x + Math.max(0, y), 0);
  const eleitorado = unidades.reduce((x, u) => x + u.eleitorado, 0);
  const comp = Math.round(eleitorado * cen.comparecimento / 100);
  const validos = Math.round(comp * (1 - cen.invalidos / 100));
  const ambito = cen.ambito ?? 'br';
  return (
    <div className="campo">
      <label className="campo-rotulo" htmlFor={`${idLista}-amb`}>Onde é a eleição</label>
      <select id={`${idLista}-amb`} className="select" value={ambito}
        onChange={(e) => mudar((c) => ({ ...c, ambito: e.target.value, ajustes: c.ajustes.filter((a) => a.alvo === 'br' || a.alvo === e.target.value) }))}>
        <option value="br">Brasil inteiro (Presidente)</option>
        {UFS_SIGLA.map((u) => <option key={u} value={u}>{nomeAbrangencia(u)} (Governador)</option>)}
      </select>

      <span className="campo-rotulo" style={{ marginTop: 10 }}>Candidatos e % dos votos válidos</span>
      <datalist id={idLista}>{PARTIDOS.map((p, k) => <option key={p.sigla} value={p.sigla}>{`${p.numero} · ${p.nome}${k >= ATUAIS ? ' (extinto)' : ''}`}</option>)}</datalist>
      <div className="sim-tabela">
        {cen.cands.map((c, i) => {
          const p = PARTIDOS.find((x) => x.sigla === c.partido);
          return (
            <div key={i} className="sim-linha">
              <input type="color" value={c.cor ?? '#888888'} aria-label={`Cor de ${c.nome}`} onChange={(e) => setCand(i, 'cor', e.target.value)} />
              <input className="sim-texto" value={c.nome} aria-label="Nome" onChange={(e) => setCand(i, 'nome', e.target.value)} />
              <input className="sim-texto sim-curto" list={idLista} value={c.partido} aria-label="Partido (escolha da lista ou digite)" title={p ? `${p.numero} · ${p.nome}` : 'Partido próprio'}
                onChange={(e) => escolherPartido(i, e.target.value)} />
              <input className="sim-num" type="number" min={0} max={100} step={0.5} value={cen.base[i] ?? 0} aria-label="% dos votos válidos"
                onChange={(e) => mudar((x) => ({ ...x, base: x.base.map((b, k) => (k === i ? Number(e.target.value) : b)) }))} />
              <button type="button" className="sim-x" aria-label={`Tirar ${c.nome}`} disabled={cen.cands.length <= 2}
                onClick={() => mudar((x) => ({
                  ...x, cands: x.cands.filter((_, k) => k !== i), base: x.base.filter((_, k) => k !== i),
                  ajustes: x.ajustes.filter((a) => a.cand !== i).map((a) => ({ ...a, cand: a.cand > i ? a.cand - 1 : a.cand })),
                  retiradas: x.retiradas.filter((r) => r.cand !== i && r.para !== i).map((r) => ({ ...r, cand: r.cand > i ? r.cand - 1 : r.cand, para: r.para !== null && r.para > i ? r.para - 1 : r.para })),
                }))}>×</button>
            </div>
          );
        })}
      </div>
      <p className={`marca-sub dica-nivel${Math.abs(soma - 100) > 0.05 ? ' sim-aviso' : ''}`}>
        Soma: {soma.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%{Math.abs(soma - 100) > 0.05 ? ' — o simulador reparte na proporção (cada um vale % ÷ soma).' : ' ✓'}
        {Math.abs(soma - 100) > 0.05 && soma > 0 ? (
          <button type="button" className="botao-pequeno" style={{ marginLeft: 6 }}
            onClick={() => mudar((c) => { const sm = c.base.reduce((x, y) => x + Math.max(0, y), 0) || 1; return { ...c, base: c.base.map((b) => Math.round(Math.max(0, b) / sm * 1000) / 10) }; })}>Ajustar para 100%</button>
        ) : null}
      </p>
      <div className="sim-botoes">
        <button type="button" className="botao-pequeno" disabled={cen.cands.length >= 12}
          onClick={() => mudar((c) => ({ ...c, cands: [...c.cands, { nome: `Candidato ${String.fromCharCode(65 + c.cands.length)}`, partido: '', cor: '#6b8e23' }], base: [...c.base, 5] }))}>+ Candidato</button>
        <button type="button" className="botao-pequeno" onClick={() => mudar((c) => ({ ...c, semente: Math.floor(Math.random() * 1e9) }))}>Sortear o mapa de novo</button>
      </div>

      <span className="campo-rotulo" style={{ marginTop: 10 }}>Votação</span>
      <div className="sim-votacao">
        <label>Comparecimento
          <span><input className="sim-num" type="number" min={30} max={100} step={0.5} value={cen.comparecimento} onChange={(e) => mudar((c) => ({ ...c, comparecimento: Math.min(100, Math.max(30, Number(e.target.value))) }))} />% do eleitorado</span>
        </label>
        <input type="range" min={30} max={100} step={0.5} value={cen.comparecimento} aria-label="Comparecimento" onChange={(e) => mudar((c) => ({ ...c, comparecimento: Number(e.target.value) }))} />
        <label>Brancos e nulos
          <span><input className="sim-num" type="number" min={0} max={50} step={0.5} value={cen.invalidos} onChange={(e) => mudar((c) => ({ ...c, invalidos: Math.min(50, Math.max(0, Number(e.target.value))) }))} />% de quem votou</span>
        </label>
        <input type="range" min={0} max={50} step={0.5} value={cen.invalidos} aria-label="Brancos e nulos" onChange={(e) => mudar((c) => ({ ...c, invalidos: Number(e.target.value) }))} />
        <label>Variação entre municípios
          <span>{pct(cen.ruido, 0)}</span>
        </label>
        <input type="range" min={0} max={1} step={0.05} value={cen.ruido} aria-label="Variação entre municípios" onChange={(e) => mudar((c) => ({ ...c, ruido: Number(e.target.value) }))} />
      </div>
      {eleitorado ? (
        <dl className="sim-conta">
          <div><dt>Eleitorado (2022)</dt><dd className="num">{votos(eleitorado)}</dd></div>
          <div><dt>Votam</dt><dd className="num">{votos(comp)}</dd></div>
          <div><dt>Brancos e nulos</dt><dd className="num">{votos(comp - validos)}</dd></div>
          <div><dt>Votos válidos</dt><dd className="num">{votos(validos)}</dd></div>
          {cen.cands.map((c, i) => (
            <div key={i}><dt>{c.nome || '—'}</dt><dd className="num">≈ {votos(Math.round(validos * Math.max(0, cen.base[i] ?? 0) / (soma || 1)))}</dd></div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

const ALVOS: [string, string][] = [['br', 'Brasil inteiro'], ...Object.entries(GRANDES_REGIOES).map(([k, r]) => [k, r.nome] as [string, string]), ...UFS_SIGLA.map((u) => [u, u.toUpperCase()] as [string, string])];

function EditorAjustes({ cen, mudar, ambito }: { cen: Cenario; mudar: Mudar; ambito: string }) {
  const alvos = ambito === 'br' ? ALVOS : ALVOS.filter(([k]) => k === 'br' || k === ambito);
  const set = (i: number, d: Partial<AjusteSim>) => mudar((c) => ({ ...c, ajustes: c.ajustes.map((a, k) => (k === i ? { ...a, ...d } : a)) }));
  if (!cen.cands.length) return null;
  return (
    <div className="campo">
      <span className="campo-rotulo">Ajustes (pontos percentuais)</span>
      {cen.ajustes.map((a, i) => (
        <div key={i} className="sim-linha">
          <select className="select sim-sel" value={a.cand} aria-label="Candidato" onChange={(e) => set(i, { cand: Number(e.target.value) })}>
            {cen.cands.map((c, k) => <option key={k} value={k}>{c.nome}</option>)}
          </select>
          <select className="select sim-sel" value={a.alvo} aria-label="Onde" onChange={(e) => set(i, { alvo: e.target.value })}>
            {alvos.map(([k, r]) => <option key={k} value={k}>{k === 'br' && ambito !== 'br' ? 'Estado inteiro' : r}</option>)}
          </select>
          <input className="sim-num" type="number" min={-50} max={50} step={0.5} value={a.pp} aria-label="Pontos percentuais" onChange={(e) => set(i, { pp: Number(e.target.value) })} />
          <button type="button" className="sim-x" aria-label="Tirar o ajuste" onClick={() => mudar((c) => ({ ...c, ajustes: c.ajustes.filter((_, k) => k !== i) }))}>×</button>
        </div>
      ))}
      <button type="button" className="botao-pequeno" onClick={() => mudar((c) => ({ ...c, ajustes: [...c.ajustes, { cand: 0, alvo: 'br', pp: 2 }] }))}>+ Ajuste</button>
      <p className="marca-sub dica-nivel">Ex.: +5 para um candidato no Nordeste soma 5 pontos à fatia dele em cada município da região (o resto se ajusta).</p>
    </div>
  );
}

function EditorRetiradas({ cen, mudar }: { cen: Cenario; mudar: Mudar }) {
  const set = (i: number, d: Partial<RetiradaSim>) => mudar((c) => ({ ...c, retiradas: c.retiradas.map((r, k) => (k === i ? { ...r, ...d } : r)) }));
  if (cen.cands.length < 2) return null;
  return (
    <div className="campo">
      <span className="campo-rotulo">Coligações e desistências</span>
      {cen.retiradas.map((r, i) => (
        <div key={i} className="sim-linha sim-linha-quebra">
          <select className="select sim-sel" value={r.cand} aria-label="Quem sai" onChange={(e) => set(i, { cand: Number(e.target.value) })}>
            {cen.cands.map((c, k) => <option key={k} value={k}>{c.nome} sai</option>)}
          </select>
          <select className="select sim-sel" value={r.para ?? ''} aria-label="Apoia" onChange={(e) => set(i, { para: e.target.value === '' ? null : Number(e.target.value) })}>
            <option value="">sem apoio: votos repartidos</option>
            {cen.cands.map((c, k) => (k === r.cand ? null : <option key={k} value={k}>apoia {c.nome}</option>))}
          </select>
          {r.para !== null ? (
            <label className="sim-pct"><input className="sim-num" type="number" min={0} max={100} value={r.pct} onChange={(e) => set(i, { pct: Number(e.target.value) })} /> % dos votos vão para o apoiado</label>
          ) : null}
          <button type="button" className="sim-x" aria-label="Desfazer" onClick={() => mudar((c) => ({ ...c, retiradas: c.retiradas.filter((_, k) => k !== i) }))}>×</button>
        </div>
      ))}
      <button type="button" className="botao-pequeno" onClick={() => mudar((c) => ({ ...c, retiradas: [...c.retiradas, { cand: c.cands.length - 1, para: 0, pct: 70 }] }))}>+ Coligação ou desistência</button>
    </div>
  );
}

function Placar({ cen, apurado, final, faixas, t, erro, total }: {
  cen: Cenario; apurado: ReturnType<typeof apuradoAte> | null; final: ReturnType<typeof apuradoAte> | null; faixas: Faixas[]; t: number; erro: string | null; total: number;
}) {
  const val = apurado?.validos || 0;
  const linhas = apurado ? cen.cands.map((c, i) => ({ i, c, v: apurado.votos[i] ?? 0, cor: faixas[i]?.['50'] ?? NEUTRO['50'] })).sort((x, y) => y.v - x.v) : [];
  const fval = final?.validos || 0;
  const fl = final ? cen.cands.map((c, i) => ({ c, v: final.votos[i] ?? 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v) : [];
  const fim = t >= 1 && fl.length;
  const turnoUnico = cen.modo === 'real' && cen.turno === 2;
  const venceu = fim && (turnoUnico || fl.length < 3 || fl[0].v / fval > 0.5);
  return (
    <aside className="painel" aria-label="Placar da simulação">
      <header className="painel-topo">
        <h1 className="titulo">{t >= 1 ? 'Resultado da simulação' : 'Apurando…'}</h1>
        <p className="contexto">{pct(t >= 1 ? 1 : apurado?.urnas ?? 0, 2)} das seções apuradas{apurado ? ` · ${votos(apurado.cidadesFechadas)} de ${votos(total)} municípios com tudo apurado` : ''}</p>
        <div className="sim-progresso" aria-hidden><i style={{ transform: `scaleX(${t >= 1 ? 1 : apurado?.urnas ?? 0})` }} /></div>
        {fim ? (
          <p className="sim-veredito">
            {venceu ? <>Eleito: <strong>{fl[0].c.nome}</strong> ({pct(fl[0].v / fval, 2)})</> : <>2º turno: <strong>{fl[0].c.nome}</strong> × <strong>{fl[1].c.nome}</strong></>}
          </p>
        ) : null}
      </header>
      {erro ? <div className="aviso" role="alert"><p>{erro}</p></div> : null}
      {apurado ? (
        <dl className="indicadores">
          <div><dt>Votos válidos</dt><dd className="num">{votos(Math.round(val))}</dd></div>
          <div><dt>Comparecimento</dt><dd className="num">{votos(Math.round(apurado.comparecimento))}</dd></div>
        </dl>
      ) : null}
      <ul className="lista">
        {linhas.map((l) => {
          const pc = val ? l.v / val : 0;
          const ini = l.c.nome.split(' ').filter((x) => x.length > 2).map((x) => x[0]).join('').slice(0, 2).toUpperCase() || l.c.nome.slice(0, 2).toUpperCase();
          return (
            <li key={l.i}>
              <div className="linha">
                <span className="avatar num" data-digitos={ini.length} style={{ '--cor': l.cor, color: textoSobre(l.cor) } as React.CSSProperties}>{ini}</span>
                <span className="linha-info">
                  <span className="linha-nome">{l.c.nome}</span>
                  <span className="linha-meta">{l.c.partido}{cen.retiradas.some((r) => r.cand === l.i) ? ' · saiu da disputa' : ''}</span>
                </span>
                <span className="linha-num"><span className="num linha-pct">{pct(pc, 2)}</span><span className="num linha-votos">{votos(Math.round(l.v))} votos</span></span>
                <span className="barra" aria-hidden><i style={{ background: l.cor, transform: `scaleX(${Math.min(1, pc)})` }} /></span>
              </div>
            </li>
          );
        })}
      </ul>
      <footer className="rodape">
        <p>
          Cenário simulado, não é resultado oficial. {cen.modo === 'real'
            ? `Parte dos votos reais de Presidente em ${cen.ano}${cen.turno === 2 ? ' (2º turno)' : ''} em cada município (TSE); os ajustes somam pontos à fatia de cada candidato e as desistências passam os votos adiante.`
            : 'Candidatos inventados, espalhados pelo eleitorado real de 2022 (TSE) com a variação escolhida entre os municípios.'}{' '}
          As urnas chegam aos poucos, como numa apuração de verdade: as cidades pequenas aparecem de uma vez num momento sorteado e as grandes, com mais urnas, começam cedo e vão até o fim.
        </p>
      </footer>
    </aside>
  );
}
