'use client';
import { formatarComposicao } from '@/lib/coligacao';
import ForaDaSoma, { BotaoDesmarcar } from './ForaDaSoma';
import Link from 'next/link';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { acharFoto, daAcervo, normalizar, type ArquivoFoto } from '@/lib/pastaFotos';
import { textoSobre, type Faixas } from '@/lib/cores';
import { IconeCor, SeletorCor } from './SeletorCor';
import { preCarregar, urlResultadoNivel, type Local, type Nivel } from '@/lib/dados';
import { temCargo } from '@/lib/anos';
import { normalizarChave, pastaLogo, useLogos } from '@/lib/logos';
import { CARGOS, UFS, type Arquivo, type Cargo, type CargoSlug, type Turno } from '@/lib/dominio';
import { pct, titulo, votos } from '@/lib/formato';
import { bancada, type Foco, type Linha, type Visao } from '@/lib/resultados';

interface Props {
  ano: number;
  cargo: Cargo;
  abr: string;
  turno: Turno;
  nomeRecorte: string;
  /** bairro, município, zona: linha abaixo do título no nível zonas/locais */
  contexto?: string | null;
  /** aviso do município selecionado (ex.: resultado parcial) */
  nota?: string | null;
  nivel: Nivel;
  /** locais de votação da zona ou do bairro selecionado */
  locais?: Local[] | null;
  /** município selecionado no estado: botão para abrir a visão da cidade */
  aoAbrirCidade?: () => void;
  /** atalhos da seleção: cidades somadas → por bairros ou locais; bairros escolhidos → só os locais deles */
  acoesSelecao?: { rotulo: string; detalhe?: string; acao: () => void }[];
  /** clicar num local da lista abre ele no nível Locais */
  aoEscolherLocal?: (id: string) => void;
  trilha: { rotulo: string; acao: () => void; href?: string }[];
  visao: Visao | null;
  /** contador de vitórias por linha (ADR 0024); semDado > 0: mapa parcial */
  vitorias?: Vitorias | null;
  arquivo: Arquivo | null;
  foco: Foco;
  ausente: boolean;
  erro: string | null;
  temSelecao: boolean;
  hrefCargo: (c: CargoSlug) => string;
  turnoPossivel: (t: Turno) => boolean;
  aoMudarTurno: (t: Turno) => void;
  aoFocar: (chave: string | null) => void;
  /** com foco: mapa só onde ele venceu (true) ou o degradê do % em todo lugar (false) */
  focoSoVitorias: boolean;
  aoMudarFocoSoVitorias: (v: boolean) => void;
  /** cores escolhidas pelo usuário (null no modo daltônico: o seletor some) */
  coresEscolhidas: Record<string, string[]> | null;
  aoEscolherCor: (chave: string, faixas: string[] | null) => void;
  aoRestaurarCores: () => void;
  /** candidatos desmarcados (ids, ADR 0066) */
  fora: Set<string>;
  aoDesmarcar: (id: string) => void;
  aoLimparFora: () => void;
  /** quem ocupava o cargo na eleição (ADR 0138) */
  titulares?: Titular[] | null;
  /** duas versões do mapa (ADR 0128) */
  cenario?: { rotulos: [string, string]; nota: string; atual: 1 | 2; aoMudar: (n: 1 | 2) => void } | null;
}

const POR_PAGINA = 40;
export interface Vitorias {
  porLinha: Map<string, { n: number; capital: boolean }>;
  /** singular e plural: município(s), zona(s), bairro(s), local(is) de votação, estado(s) */
  unidade: [string, string];
  /** "Capital" no estado, o nome da capital do país no Brasil, null fora dos municípios */
  capital: string | null;
  semDado: number;
  total: number;
}

/** "Vencedor em 38 municípios + Capital" */
export function textoVitorias(v: Vitorias, chave: string): string | null {
  const x = v.porLinha.get(chave);
  if (!x || (!x.n && !x.capital)) return null;
  const cap = x.capital ? (v.capital === 'Capital' ? 'Capital' : v.capital) : null;
  if (!x.n) return v.capital === 'Capital' ? 'Vencedor na Capital' : `Vencedor em ${cap}`;
  return `Vencedor em ${votos(x.n)} ${x.n === 1 ? v.unidade[0] : v.unidade[1]}${cap ? ` + ${cap}` : ''}`;
}

const UNIDADE: Record<Nivel, string> = { municipios: 'município', zonas: 'zona', bairros: 'bairro', locais: 'local de votação' };

function Painel(p: Props) {
  const { cargo, abr, turno, visao, arquivo, foco } = p;
  // desmarcar candidatos (ADR 0066): só no majoritário, com o arquivo completo
  const desmarcavel = !!arquivo && !arquivo.resumo && arquivo.tipo === 'maj';
  const idDaLinha = (chave: string) => (arquivo && !arquivo.resumo && chave.startsWith('c:') ? arquivo.cands[Number(chave.slice(2))]?.id ?? null : null);
  const foraDaLista = (chave: string) => { const id = idDaLinha(chave); return !!id && p.fora.has(id); };
  const [aba, setAba] = useState<'partidos' | 'candidatos'>(cargo.slug === 'prefeito' || cargo.slug === 'vice-prefeito' ? 'candidatos' : 'partidos');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [seletor, setSeletor] = useState<{ partido: string; nome: string; ordem: number; atual: Faixas } | null>(null);
  const abrirSeletor = useCallback((l: Linha) => setSeletor({ partido: l.partido, nome: l.nome, ordem: l.ordemPartido ?? 1, atual: l.faixas }), []);
  const fecharSeletor = useCallback(() => setSeletor(null), []);
  useEffect(() => setLimite(POR_PAGINA), [cargo.slug, abr, p.nomeRecorte]);
  // Prefeito: o arquivo do estado é por partido (cada cidade com a sua disputa), mas a lista abre nos candidatos
  useEffect(() => setAba(cargo.slug === 'prefeito' || cargo.slug === 'vice-prefeito' ? 'candidatos' : 'partidos'), [cargo.slug]);

  // gaveta (celular)
  const [aberta, setAberta] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const inicio = useRef<{ y: number; aberta: boolean } | null>(null);
  const aoApertar = useCallback((e: React.PointerEvent) => {
    inicio.current = { y: e.clientY, aberta };
    setArrastando(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [aberta]);
  const aoMover = useCallback((e: React.PointerEvent) => {
    if (!inicio.current || !ref.current) return;
    const dy = e.clientY - inicio.current.y;
    // altura da gaveta recolhida: a mesma do CSS (--espiada, menor no celular)
    const espiada = parseFloat(getComputedStyle(ref.current).getPropertyValue('--espiada')) || 300;
    const base = inicio.current.aberta ? 0 : ref.current.offsetHeight - espiada;
    ref.current.style.transform = `translateY(${Math.max(0, base + dy)}px)`;
  }, []);
  const aoSoltar = useCallback((e: React.PointerEvent) => {
    if (!inicio.current || !ref.current) return;
    const dy = e.clientY - inicio.current.y;
    ref.current.style.transform = '';
    setArrastando(false);
    setAberta(Math.abs(dy) < 6 ? !inicio.current.aberta : dy < 0);
    inicio.current = null;
  }, []);

  const focoChave = foco ? `${foco.tipo}:${foco.idx}` : null;
  const prop = visao?.tipo === 'prop';
  // eleição municipal: na cidade, a lista de candidatos é só a dela (cabe por zona, bairro e local)
  const porPartido = p.nivel !== 'municipios' && !cargo.municipal;
  const abaAtiva = porPartido ? 'partidos' : aba;
  const t = visao?.totais;
  const votosPorEleitor = (arquivo && !arquivo.resumo && arquivo.votosPorEleitor) || 1;

  return (
    <aside
      ref={ref}
      className="painel"
      aria-label="Resultados"
      data-aberta={aberta}
      data-arrastando={arrastando}
    >
      <button
        className="puxador"
        aria-label={aberta ? 'Recolher resultados' : 'Expandir resultados'}
        aria-expanded={aberta}
        onPointerDown={aoApertar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setAberta((a) => !a)}
      />

      <nav className="abas" aria-label="Cargo">
        {CARGOS.filter((c) => temCargo(p.ano, c.slug)).map((c) => (
          <Link
            key={c.slug}
            href={p.hrefCargo(c.slug)}
            aria-current={c.slug === cargo.slug ? 'page' : undefined}
            scroll={false}
            onMouseEnter={() => (c.municipal || cargo.municipal) && p.nivel !== 'municipios' ? undefined : preCarregar(urlResultadoNivel(p.ano, c.slug, 1, abr === 'exterior' ? 'br' : abr, p.nivel))}
          >
            {c.curto}
          </Link>
        ))}
      </nav>

      <header className="painel-topo">
        {p.trilha.length ? (
          <nav className="trilha" aria-label="Voltar para">
            {p.trilha.map((t, i) => (
              <span key={`${i}-${t.rotulo}`}>
                {i > 0 ? ' / ' : null}
                {t.href ? <Link href={t.href} scroll={false}>{t.rotulo}</Link> : <button onClick={t.acao}>{t.rotulo}</button>}
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="titulo">{p.nomeRecorte}</h1>
        {p.contexto ? <p className="contexto">{p.contexto}</p> : null}
        {p.aoAbrirCidade ? (
          <button type="button" className="abrir-cidade" onClick={p.aoAbrirCidade}>
            Abrir detalhamento da cidade
            <span>zonas, bairros e locais de votação</span>
          </button>
        ) : null}
        {p.acoesSelecao?.map((a) => (
          <button key={a.rotulo} type="button" className="abrir-cidade" onClick={a.acao}>
            {a.rotulo}
            {a.detalhe ? <span>{a.detalhe}</span> : null}
          </button>
        ))}
        <p className="subtitulo">
          {cargo.nome}{p.ano >= 1989 ? `, ${turno}º turno` : ''}
          {arquivo && !arquivo.resumo && (arquivo as { detalhe?: string }).detalhe ? `. ${(arquivo as { detalhe?: string }).detalhe}: ${arquivo.fonte?.split(' (')[0] ?? ''}`
            : arquivo && (!arquivo.resumo || arquivo.municipal) && arquivo.fonte ? `. ${(arquivo as { soEstados?: boolean }).soEstados ? 'Por estado' : /zona eleitoral/.test(arquivo.fonte) ? 'Por zona eleitoral (os municípios de cada zona aparecem juntos)' : 'Por município'}: ${(arquivo as { soEstados?: boolean }).soEstados ? arquivo.fonte.replace(/ \(votos por estado\)$/, '') : arquivo.fonte.split(',')[0]}`
            : arquivo && !arquivo.resumo && arquivo.oficial && !arquivo.oficial.municipios ? '. Votos válidos, só o total do estado'
            : p.ano < 1989 || p.ano === 1990 ? `. ${arquivo && !arquivo.resumo && !arquivo.semTotais && arquivo.total.t[1] ? 'Por' : 'Votos válidos, por'} município: acervo Sigoli.TSE` : p.ano === 1989 ? '. Totalização final, por município: Geografia do Voto' : p.ano !== 2026 ? '. Totalização final do TSE' : arquivo && !arquivo.resumo && arquivo.atualizado ? `. Dados do TSE de ${arquivo.atualizado.split(' ')[0]}` : ''}
        </p>
        {arquivo && !arquivo.resumo && arquivo.oficial && (!cargo.federal || p.abr === 'br') ? (
          <p className="subtitulo">
            Total do {cargo.federal ? 'Brasil' : 'estado'}: resultado final oficial{arquivo.oficial.fonte ? ` (${arquivo.oficial.fonte.split(',')[0]})` : ''}.{' '}
            {arquivo.oficial.municipios ? <>O mapa tem {arquivo.oficial.municipios} {/zona eleitoral/.test(arquivo.fonte ?? '') ? 'municípios com resultado (por zona eleitoral)' : 'municípios com resultado por município'}.</>
              : Object.keys(arquivo.mun).length ? 'Por município, o mapa é parcial (veja o aviso abaixo).'
              : 'Ainda não há o resultado por município: o mapa deixa o estado em cinza (no mapa do Brasil por estado, ele aparece com a cor do vencedor).'}
          </p>
        ) : null}
        {p.nota ? <p className="subtitulo nota-municipio">{p.nota}</p> : null}
        {p.titulares?.length ? <LinhaTitular titulares={p.titulares} ano={p.ano} cargo={cargo.slug} uf={p.abr} candidatos={visao?.candidatos ?? []} /> : null}
        {p.cenario ? (
          <>
            <div className="segmentado" role="group" aria-label="Versão do mapa">
              {([1, 2] as const).map((n) => (
                <button key={n} aria-pressed={p.cenario!.atual === n} onClick={() => p.cenario!.aoMudar(n)}>{p.cenario!.rotulos[n - 1]}</button>
              ))}
            </div>
            <p className="subtitulo">{p.cenario.nota}</p>
          </>
        ) : null}
        {/* o Vice de 1964 (ADR 0150): dois escrutínios no Congresso */}
        {cargo.turnos.length > 1 && (p.ano >= 1989 || p.turnoPossivel(2)) ? (
          <div className="segmentado" role="group" aria-label="Turno">
            {([1, 2] as Turno[]).map((n) => (
              <button
                key={n}
                aria-pressed={turno === n}
                disabled={!p.turnoPossivel(n)}
                title={!p.turnoPossivel(n) ? (cargo.municipal ? 'Não houve 2º turno nesta cidade' : 'Não houve 2º turno neste estado') : undefined}
                onClick={() => p.aoMudarTurno(n)}
              >
                {n}º {p.ano < 1989 ? 'escrutínio' : 'turno'}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {p.ausente ? (
        <div className="aviso" role="status">
          <p>Ainda não há resultados publicados para este recorte.</p>
          <p>Os dados são gerados a partir dos arquivos oficiais do TSE. Escolha outro estado ou cargo.</p>
        </div>
      ) : p.erro ? (
        <div className="aviso" role="alert">
          <p>Não foi possível carregar os resultados.</p>
          <p>Verifique sua conexão e recarregue a página.</p>
        </div>
      ) : null}

      {t && t[0] + t[1] + t[4] + t[5] > 0 ? (
        <dl className="indicadores">
          {/* sem eleitorado (1994 por zona: a votação por seção não traz os aptos) só brancos e nulos */}
          {t[0] ? <div><dt>Comparecimento</dt><dd className="num">{pct(t[1] / t[0])}</dd></div> : null}
          {t[0] ? <div><dt>Abstenção</dt><dd className="num">{pct(t[2] / t[0])}</dd></div> : null}
          {/* fontes antigas com o número de votantes mas sem o eleitorado: mostra o número */}
          {!t[0] && t[1] ? <div><dt>Votantes</dt><dd className="num">{t[1].toLocaleString('pt-BR')}</dd></div> : null}
          {t[4] || t[5] ? <>
            <div><dt>Brancos</dt><dd className="num">{pct(t[4] / ((t[1] || 1) * votosPorEleitor))}</dd></div>
            <div><dt>Nulos</dt><dd className="num">{pct(t[5] / ((t[1] || 1) * votosPorEleitor))}</dd></div>
          </> : t[1] * votosPorEleitor > t[3] ? <div><dt>Brancos e nulos</dt><dd className="num">{pct((t[1] * votosPorEleitor - t[3]) / (t[1] * votosPorEleitor))}</dd></div> : null}
        </dl>
      ) : null}

      {visao?.tipo === 'resumo' && visao.bancadas ? (
        <ResumoMunicipal ano={p.ano} visao={visao} cargo={cargo} turno={turno} />
      ) : visao?.tipo === 'resumo' && visao.eleitosPorUf ? (
        <Resumo ano={p.ano} visao={visao} cargo={cargo} turno={turno} />
      ) : visao ? (
        <>
          {prop && porPartido ? (
            <p className="dica">
              Nas zonas, bairros e locais, os deputados aparecem por partido. O voto em cada candidato está no mapa por município.
            </p>
          ) : prop ? (
            <div style={{ padding: '14px 20px 0' }}>
              <div className="segmentado" role="group" aria-label="Agrupar por">
                <button aria-pressed={aba === 'partidos'} onClick={() => setAba('partidos')}>Partidos</button>
                <button aria-pressed={aba === 'candidatos'} onClick={() => setAba('candidatos')}>Candidatos</button>
              </div>
            </div>
          ) : null}
          <p className="dica">
            {focoChave
              ? p.focoSoVitorias
                ? `Mapa mostrando só onde este concorrente venceu, no degradê do % dele; onde outro venceu fica cinza. Clique de novo no nome para voltar.`
                : `Mapa mostrando o % deste concorrente em cada ${UNIDADE[p.nivel]}. Clique de novo para voltar.`
              : 'Clique num nome para ver onde ele teve mais votos.'}
          </p>
          {focoChave ? (
            <div className="segmentado modo-foco" role="group" aria-label="Como mostrar o concorrente no mapa">
              <button type="button" aria-pressed={!p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(false)}>Degradê do %</button>
              <button type="button" aria-pressed={p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(true)}>Só onde venceu</button>
            </div>
          ) : null}
          {p.vitorias?.semDado ? (
            <p className="aviso-parcial" role="note">
              <strong>Votação localizada parcial:</strong> {votos(p.vitorias.semDado)} de {votos(p.vitorias.total)} {p.vitorias.unidade[1]} do mapa
              ainda sem resultado. A contagem de vitórias pode mudar com mais informações.
            </p>
          ) : null}
          {visao.parciais && !visao.parciais.comDegrade ? (
            <p className="aviso-parcial" role="note">
              <strong>Mapa parcial:</strong>{' '}
              {[visao.parciais.v ? `em ${votos(visao.parciais.v)} municípios a fonte só traz o vencedor${visao.parciais.soVencedor.size < visao.parciais.v ? ' (em parte deles, com a faixa da porcentagem)' : ' (pintados na cor-base dele)'}` : '',
                visao.parciais.pct ? `em ${votos(visao.parciais.pct)}, só as porcentagens` : ''].filter(Boolean).join('; ')}.
              {' '}Esses municípios não entram nas somas; o total é o da fonte do estado.
            </p>
          ) : null}
          <ListaComLogos cargoFoto={cargo.slug} ufFoto={abr} presidente={cargo.slug === 'presidente'}
            ano={p.ano}
            vitorias={p.vitorias}
            semLegenda={!!(arquivo && !arquivo.resumo && arquivo.semLegenda)}
            linhas={(prop && abaAtiva === 'partidos' ? visao.partidos : visao.candidatos.filter((l) => !foraDaLista(l.chave))).slice(0, limite)}
            focoChave={focoChave}
            aoFocar={p.aoFocar}
            mostrarSelos={!p.temSelecao || !!cargo.municipal}
            rotuloEleito={cargo.plebiscito ? 'Venceu no Brasil' : 'Eleito'}
            aoTrocarCor={p.coresEscolhidas ? abrirSeletor : undefined}
            aoDesmarcar={desmarcavel ? (l) => { const id = idDaLinha(l.chave); if (id) p.aoDesmarcar(id); } : undefined}
          />
          {desmarcavel ? (
            <ForaDaSoma
              itens={arquivo && !arquivo.resumo ? arquivo.cands.map((c, i) => ({ c, i })).filter(({ c }) => p.fora.has(c.id)).map(({ c, i }) => ({
                i, nome: c.nome === c.partido ? c.partido : `${titulo(c.nome)} (${c.partido})`,
                cor: visao.candidatos.find((l) => l.chave === `c:${i}`)?.faixas['50'] ?? '#888888',
              })) : []}
              aoVoltar={(i) => { const id = arquivo && !arquivo.resumo ? arquivo.cands[i]?.id : null; if (id) p.aoDesmarcar(id); }}
              aoLimpar={p.aoLimparFora}
            />
          ) : null}
          {seletor && p.coresEscolhidas ? (
            <SeletorCor
              partido={seletor.partido}
              nome={seletor.nome}
              ordem={seletor.ordem}
              atual={seletor.atual}
              escolhidas={p.coresEscolhidas}
              aoEscolher={(chave, f) => { p.aoEscolherCor(chave, f); setSeletor(null); }}
              aoRestaurarTodas={() => { p.aoRestaurarCores(); setSeletor(null); }}
              aoFechar={fecharSeletor}
            />
          ) : null}
          {(prop && abaAtiva === 'partidos' ? visao.partidos : visao.candidatos).length > limite ? (
            <button className="mais" onClick={() => setLimite((l) => l + POR_PAGINA)}>
              Mostrar mais {Math.min(POR_PAGINA, (abaAtiva === 'partidos' && prop ? visao.partidos : visao.candidatos).length - limite)}
            </button>
          ) : null}
          {/* Presidente nos anos de resumo (ADR 0134): depois dos candidatos, o vencedor de cada estado */}
          {visao.eleitosPorUf ? <Resumo ano={p.ano} visao={visao} cargo={cargo} turno={turno} /> : null}
        </>
      ) : null}

      {p.locais?.length ? (
        <details className="locais-bairro">
          <summary>
            {p.locais.length} {p.locais.length === 1 ? 'local de votação' : 'locais de votação'} {p.nivel === 'zonas' ? 'nesta zona' : p.nivel === 'locais' ? 'nesta área' : 'neste bairro'}
          </summary>
          <ul>
            {p.locais.map((l) => (
              <li key={l.id}>
                {p.aoEscolherLocal ? (
                  <button type="button" onClick={() => p.aoEscolherLocal!(l.id)}>
                    <span>{titulo(l.nome)}</span>
                    <span className="num">Zona {l.zona} · {votos(l.eleitorado)} eleitores</span>
                  </button>
                ) : (
                  <>
                    <span>{titulo(l.nome)}</span>
                    <span className="num">Zona {l.zona} · {votos(l.eleitorado)} eleitores</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <footer className="rodape">
        Fonte: {arquivo && (!arquivo.resumo || arquivo.municipal) && arquivo.fonte ? <>{arquivo.fonte}</>
          : p.ano === 2026 ? <a href="https://resultados.tse.jus.br" target="_blank" rel="noreferrer">TSE, resultados oficiais 2026</a>
          : p.ano < 1989 || p.ano === 1990 ? <>acervo de planilhas de Matheus Sigoli (votos válidos por município){p.ano === 1978 ? ', conferido com os totais do Senado Federal' : ''}</>
          : p.ano === 1989 ? <><a href="https://geografiadovoto.com/fontes/" target="_blank" rel="noreferrer">Geografia do Voto</a> (IpeaData com correções), conferido com o <a href="https://dadosabertos.tse.jus.br/dataset/resultados-1989" target="_blank" rel="noreferrer">TSE por UF</a>; exterior por país: livros do TSE <i>Eleições 89</i>, Turnos I e II</>
          : <><a href="https://dadosabertos.tse.jus.br" target="_blank" rel="noreferrer">TSE, dados abertos {p.ano}</a>{p.ano === 1994 && p.cargo.slug === 'presidente' ? <>; exterior por país: relatório do TSE <i>Eleições 1994, Exterior</i> (totalização de 12/10/1994)</> : null}</>}.
        {arquivo && !arquivo.resumo && arquivo.oficial?.fonte && (!cargo.federal || p.abr === 'br') ? <> Total do {cargo.federal ? 'Brasil' : 'estado'}: {arquivo.oficial.fonte}.</> : null}
        {' '}{(p.arquivo as { soEstados?: boolean } | null)?.soEstados ? 'Malha: limites estaduais da época (acervo Sigoli.TSE)' : <>Malha municipal: {MALHA_HISTORICA[p.ano] ? `${Number(MALHA_HISTORICA[p.ano]) < 1950 ? 'acervo Sigoli.TSE' : 'IBGE'}, malha municipal histórica de ${MALHA_HISTORICA[p.ano]} (municípios da época)` : 'IBGE 2025'}</>}. Percentuais de candidatos sobre votos válidos.
      </footer>
    </aside>
  );
}

export interface Titular { nome: string; partido?: string; eleito_em?: number; nota?: string; fonte?: string }
/** o candidato é o titular? (nomes em formatos diferentes: «FERNANDO HENRIQUE» e «FERNANDO HENRIQUE CARDOSO») */
const mesmaPessoa = (a: string, b: string) => {
  const x = normalizar(a).split(' ').filter((t) => t.length > 2), y = normalizar(b).split(' ').filter((t) => t.length > 2);
  return x.length > 1 && y.length > 1 && (x.every((t) => y.includes(t)) || y.every((t) => x.includes(t)));
};
/** «Titular: foto, nome (partido), eleito em…» e quem disputa a reeleição (ADR 0138) */
function LinhaTitular({ titulares, ano, cargo, uf, candidatos }: { titulares: Titular[]; ano: number; cargo: string; uf?: string; candidatos: Linha[] }) {
  const [lista, setLista] = useState<ArquivoFoto[] | null>(null);
  useEffect(() => { let vivo = true; daAcervo().then((l) => { if (vivo) setLista(l); }); return () => { vivo = false; }; }, []);
  return (
    <div className="titulares">
      <span className="titulares-rotulo">{titulares.length > 1 ? 'Titulares' : 'Titular'}{cargo === 'senador' ? ' das vagas' : ''}:</span>
      {titulares.map((t) => {
        const f = lista ? acharFoto(lista, [t.nome], ano, cargo, uf && uf.length === 2 && uf !== 'br' ? uf : undefined) : null;
        const disputa = candidatos.some((l) => l.chave.startsWith('c') && mesmaPessoa(l.nome, t.nome));
        return (
          <span key={t.nome} className="titular" title={t.fonte ? `Fonte: ${t.fonte}` : undefined}>
            {f?.src ? <img className="titular-foto" src={f.src} alt="" /> : null}
            <span>
              <strong>{titulo(t.nome)}</strong>{t.partido ? ` (${t.partido})` : ''}
              <small>{t.nota ? ` · ${t.nota}` : t.eleito_em ? ` · eleito em ${t.eleito_em}` : ''}{disputa ? ' · disputa a reeleição' : ''}</small>
            </span>
          </span>
        );
      })}
    </div>
  );
}

const ROTULO_VICE: Record<string, string> = { v: 'Vice', s1: '1º suplente', s2: '2º suplente' };

/** Reserva do avatar quando não há número (ex.: resumo nacional por partido): sigla ou iniciais. */
const iniciais = (l: Linha) => {
  if (l.chave.startsWith('p')) return l.partido.replace(/[^A-Za-zÀ-ú0-9]/g, '').slice(0, 3);
  const p = l.nome.split(/\s+/).filter((x) => !/^(DA|DE|DO|DAS|DOS|E)$/.test(x));
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};

/** a lista com a logo do partido no lugar do círculo com o número (ADR 0096) */
/** fotos do acervo (ADR 0120): a foto do candidato no painel, quando o banco de fotos tem a dele (do ano e cargo; no
 * estado, a da subpasta do estado) */
function useFotos(linhas: Linha[], ano: number, cargo?: string, uf?: string) {
  const [lista, setLista] = useState<ArquivoFoto[] | null>(null);
  useEffect(() => { let vivo = true; daAcervo().then((l) => { if (vivo) setLista(l); }); return () => { vivo = false; }; }, []);
  return useMemo(() => {
    const out: Record<string, string> = {};
    if (!lista?.length || !cargo) return out;
    for (const l of linhas) {
      if (!l.chave.startsWith('c') || l.nome === l.partido) continue;
      const f = acharFoto(lista, [l.nome], ano, cargo, uf && uf.length === 2 && uf !== 'br' ? uf : undefined);
      if (f?.src) out[l.chave] = f.src;
    }
    return out;
  }, [lista, linhas, ano, cargo, uf]);
}

function ListaComLogos({ ano, presidente, cargoFoto, ufFoto, ...props }: { ano: number; presidente?: boolean; cargoFoto?: string; ufFoto?: string } & React.ComponentProps<typeof Lista>) {
  const fotos = useFotos(props.linhas, ano, cargoFoto, ufFoto);
  // logo da coligação só para Presidente; nos outros cargos vale a do partido do candidato
  const itens = props.linhas.map((l) => ({ nome: l.nome, partido: l.partido, logo: pastaLogo(l.partido), logoCol: presidente && l.coligacao ? normalizarChave(l.coligacao) : undefined }));
  const urls = useLogos('br', ano, itens, `${ano}|${presidente ? 1 : 0}|${props.linhas.map((l) => `${l.nome}/${l.partido}/${l.coligacao ?? ''}`).join(';')}`);
  const logos: Record<string, string> = {};
  props.linhas.forEach((l, i) => { if (urls[i]) logos[l.chave] = urls[i]!; });
  return <Lista {...props} logos={logos} fotos={fotos} />;
}

const Lista = memo(function Lista({ logos, fotos, linhas, focoChave, aoFocar, mostrarSelos, semLegenda, aoTrocarCor, rotuloEleito = 'Eleito', vitorias, aoDesmarcar }: {
  linhas: Linha[];
  /** tira o candidato da soma (ADR 0066) */
  aoDesmarcar?: (l: Linha) => void;
  vitorias?: Vitorias | null;
  rotuloEleito?: string;
  /** abre o seletor de cor do partido da linha */
  aoTrocarCor?: (l: Linha) => void;
  /** fonte sem voto de legenda (PDF do TRE): o total do partido é só a soma dos nominais */
  semLegenda?: boolean;
  focoChave: string | null;
  aoFocar: (chave: string | null) => void;
  mostrarSelos: boolean;
  /** chave da linha → URL da logo do partido */
  logos?: Record<string, string>;
  /** chave da linha → URL da foto do candidato (acervo) */
  fotos?: Record<string, string>;
}) {
  return (
    <ul className="lista">
      {linhas.map((l) => {
        const cor = l.faixas['50'];
        const candidato = l.chave.startsWith('c');
        return (
          <li key={l.chave}>
            <button className="linha" aria-pressed={focoChave === l.chave} onClick={() => aoFocar(l.chave)}>
              {fotos?.[l.chave] ? (
                <span className="avatar-foto" style={{ '--cor': cor } as React.CSSProperties} title={l.numero ? `${l.partido} · número ${l.numero}` : l.partido}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="avatar-foto-img" src={fotos[l.chave]} alt={titulo(l.nome)} loading="lazy" />
                </span>
              ) : logos?.[l.chave] ? (
                <span className="avatar avatar-logo" style={{ '--cor': cor } as React.CSSProperties} title={l.numero ? `${l.partido} · número ${l.numero}` : l.partido}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logos[l.chave]} alt={l.partido} loading="lazy" />
                </span>
              ) : (
                <span
                  className="avatar num"
                  data-digitos={Math.min(5, (l.numero || iniciais(l)).length)}
                  style={{ '--cor': cor, color: textoSobre(cor) } as React.CSSProperties}
                  aria-label={l.numero ? `número ${l.numero}` : undefined}
                >
                  {l.numero || iniciais(l)}
                </span>
              )}
              <span className="linha-info">
                <span className="linha-nome">
                  {candidato && l.nome !== l.partido ? `${titulo(l.nome)} (${l.partido})` : l.partido}
                  {mostrarSelos && l.eleito ? <span className="selo eleito">{rotuloEleito}</span> : null}
                  {mostrarSelos && !l.eleito && l.segundoTurno ? <span className="selo segundo">2º turno</span> : null}
                  {l.anulado ? <span className="selo anulado" title={`Destinação do voto no TSE: ${l.anulado}`}>Votos anulados</span> : null}
                  {l.impugnado ? <span className="selo anulado" title={`Destinação do voto no TSE: ${l.impugnado}. Aqui os votos estão contados nos válidos, só para comparação.`}>Impugnado, votos contados</span> : null}
                </span>
                <span className="linha-meta">
                  {l.cidade ? `${titulo(l.cidade)} · ` : ''}{candidato ? (l.numero ? `${l.partido} / ${l.numero}` : l.nome === l.partido ? '' : l.partido) : l.federacao ? `${l.federacao} / ${l.numero}` : semLegenda ? `Nominais / ${l.numero}` : `Nominais + legenda / ${l.numero}`}
                </span>
                {l.vices?.length ? (
                  <span className="linha-meta">
                    {l.vices.map((v) => `${ROTULO_VICE[v.tipo] ?? 'Vice'}: ${titulo(v.nome)}${v.partido ? ` (${v.partido})` : ''}`).join(' · ')}
                  </span>
                ) : null}
                {vitorias && textoVitorias(vitorias, l.chave) ? <span className="linha-meta linha-vitorias">{textoVitorias(vitorias, l.chave)}</span> : null}
                {l.coligacao ? (
                  <span className="linha-meta linha-col" title={l.composicao}>
                    {`${/^coliga[cç][aã]o\b/i.test(l.coligacao.trim()) ? '' : 'Coligação '}${titulo(l.coligacao)}${l.composicao ? ` (${formatarComposicao(l.composicao, l.partido, l.vices?.find((v) => v.tipo === 'v')?.partido)})` : ''}`}
                  </span>
                ) : null}
              </span>
              <span className="linha-num">
                <span className="num linha-pct">{l.anulado ? '–' : pct(l.pct, 2)}</span>
                <span className="num linha-votos">{votos(l.votos)} votos</span>
              </span>
              <span className="barra" aria-hidden>
                <i style={{ background: cor, transform: `scaleX(${Math.min(1, l.pct)})` }} />
              </span>
            </button>
            {aoTrocarCor && l.partido ? (
              <button type="button" className="trocar-cor" title={l.ordemPartido ? `Trocar a cor de ${l.nome}` : `Trocar a cor do ${l.partido}`} aria-label={l.ordemPartido ? `Trocar a cor de ${l.nome}` : `Trocar a cor do ${l.partido}`} onClick={() => aoTrocarCor(l)}>
                <IconeCor />
              </button>
            ) : null}
            {aoDesmarcar && linhas.length > 1 ? <BotaoDesmarcar nome={candidato && l.nome !== l.partido ? titulo(l.nome) : l.partido} aoDesmarcar={() => aoDesmarcar(l)} /> : null}
          </li>
        );
      })}
    </ul>
  );
});

function Resumo({ ano, visao, cargo, turno }: { ano: number; visao: Visao; cargo: Cargo; turno: Turno }) {
  const prop = cargo.tipo === 'prop';
  const eleitos = visao.eleitosPorUf!;
  const ordemUfs = Object.keys(eleitos).sort((a, b) => (UFS[a] ?? a).localeCompare(UFS[b] ?? b, 'pt-BR'));
  const corDe = new Map(visao.partidos.map((l) => [l.partido, l.faixas['50']]));
  return (
    <>
      {prop ? (
        <>
          <h2 className="secao-titulo">Bancada eleita por partido</h2>
          <div className="bancada">
            {bancada(eleitos).map(([sg, n]) => (
              <span key={sg}>
                <i className="tecla pequena" style={{ '--cor': corDe.get(sg) ?? '#888', color: textoSobre(corDe.get(sg) ?? '#888'), fontStyle: 'normal' } as React.CSSProperties}>{n}</i>
                {sg}
              </span>
            ))}
          </div>
        </>
      ) : null}
      <h2 className="secao-titulo">{prop ? 'Eleitos por estado' : cargo.slug === 'senador' ? 'Senadores eleitos por estado' : 'Resultado por estado'}</h2>
      {ordemUfs.map((uf) => (
        <section key={uf} className="uf-bloco">
          <h3><Link href={`/${ano}/${uf}/${cargo.slug}${turno === 2 ? '?t=2' : ''}`} scroll={false}>{UFS[uf]}</Link></h3>
          {prop ? (
            <p className="linha-meta" style={{ margin: 0, whiteSpace: 'normal' }}>
              {bancada({ [uf]: eleitos[uf] }).map(([sg, n]) => `${sg} ${n}`).join(', ')}
            </p>
          ) : (
            eleitos[uf].map((e) => (
              <div key={e.n + e.nome} className="eleito-mini">
                <span className="numero num pequeno" style={{ color: corDe.get(e.partido) ?? 'var(--muted)' }}>{e.n}</span>
                <span style={{ flex: 1 }}>
                  {titulo(e.nome)} <span className="linha-meta">{e.partido}</span>
                  {e.eleito ? <span className="selo eleito">Eleito</span> : <span className="selo segundo">2º turno</span>}
                </span>
                <span className="num">{votos(e.votos)}</span>
              </div>
            ))
          )}
        </section>
      ))}
    </>
  );
}

/** Brasil numa eleição municipal: prefeitos (ou vereadores) eleitos por partido e o link de cada estado. */
function ResumoMunicipal({ ano, visao, cargo, turno }: { ano: number; visao: Visao; cargo: Cargo; turno: Turno }) {
  const corDe = new Map(visao.partidos.map((l) => [l.partido, l.faixas['50']]));
  const total = visao.bancadas!.reduce((s, [, n]) => s + n, 0);
  const ufs = Object.keys(UFS).filter((uf) => uf !== 'df').sort((a, b) => UFS[a].localeCompare(UFS[b], 'pt-BR'));
  return (
    <>
      <h2 className="secao-titulo">{cargo.slug === 'prefeito' ? `Prefeitos eleitos no ${turno}º turno, por partido` : 'Vereadores eleitos por partido'} ({total.toLocaleString('pt-BR')})</h2>
      <div className="bancada">
        {visao.bancadas!.map(([sg, n]) => (
          <span key={sg}>
            <i className="tecla pequena" style={{ '--cor': corDe.get(sg) ?? '#888', color: textoSobre(corDe.get(sg) ?? '#888'), fontStyle: 'normal' } as React.CSSProperties}>{n.toLocaleString('pt-BR')}</i>
            {sg}
          </span>
        ))}
      </div>
      <p className="dica">
        No mapa, cada município tem a cor do partido {cargo.slug === 'prefeito' ? `do candidato a prefeito mais votado no ${turno}º turno` : 'mais votado para vereador'}. Escolha um estado para ver os candidatos de cada cidade.
      </p>
      <h2 className="secao-titulo">Por estado</h2>
      <div className="bancada">
        {ufs.map((uf) => (
          <Link key={uf} href={`/${ano}/${uf}/${cargo.slug}${turno === 2 ? '?t=2' : ''}`} scroll={false}>{UFS[uf]}</Link>
        ))}
      </div>
    </>
  );
}

/** a malha municipal do acervo de cada ano da República Velha (como data/malhas-historicas/anos.json) */
export const malhaRV = (a: number) => (a <= 1905 ? '1900' : a <= 1915 ? '1911' : a <= 1928 ? '1920' : '1933');

/** anos com a malha histórica do IBGE (scripts/malha-historica.mjs): escolhida por UF entre as de 1950 a 1985 */
const MALHA_HISTORICA: Record<number, string> = {
  1945: '1950',
  1835: '1872',
  // República Velha (ADR 0098): malhas do acervo de 1900, 1911, 1920 e 1933 (data/malhas-historicas/anos.json)
  ...Object.fromEntries(Array.from({ length: 42 }, (_, i) => 1889 + i).map((a) => [a, malhaRV(a)])),
  1947: '1940', 1950: '1950', 1954: '1950', 1955: '1955', 1958: '1960', 1960: '1960', 1965: '1960 e 1970', 1962: '1960', 1966: '1970', 1970: '1970', 1974: '1975', 1978: '1975', 1982: '1980 e 1985', 1986: '1985',
  1988: '1991', 1989: '1991', 1990: '1991', // do acervo (ADR 0097): a mais próxima que há; municípios criados depois da eleição voltam à origem
};

export default memo(Painel);

