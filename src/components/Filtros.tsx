'use client';
import Link from 'next/link';
import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { FAIXAS_LEGENDA, type Faixas } from '@/lib/cores';
import type { Local, Malha, Nivel, Regioes, TipoRegiao } from '@/lib/dados';
import { CONTINENTES, REGIOES_PAIS, continentesDe, regioesDoPais } from '@/lib/dados';
import { UFS, UFS_EXTINTAS, abrangenciaValida, suplementar, type Cargo, type Municipio } from '@/lib/dominio';
import type { Linha } from '@/lib/resultados';
import { semAcento, titulo } from '@/lib/formato';
import { ELEICOES, cidadeHistorica, cidadesHistoricas, temLocais, temZonas } from '@/lib/anos';
import SeletorAno from './SeletorAno';
import SeletorEstados from './SeletorEstados';
import SeletorPais from './SeletorPais';
import { BotaoApoie } from './Doacao';

interface Props {
  ano: number;
  /** link para o mesmo mapa em outro ano */
  hrefAno: (ano: number) => string;
  abr: string;
  cargo: Cargo;
  regiaoSelecionada: string | null;
  /** no Brasil, com resultado por município: mostra as grandes regiões */
  regioesPais?: boolean;
  /** vários estados juntos (?ufs=): o seletor e o que fazer ao aplicar */
  estadosJuntos?: { valor: Set<string> | null; nivelFino: string; aoAplicar: (ids: string[] | null) => void } | null;
  malha: Malha | null;
  regioes: Regioes | null;
  municipios: Municipio[] | null;
  legenda: { rotulo: string; faixas: Faixas }[];
  modoCalor: boolean;
  escalaFoco: Linha | null;
  tema: 'escuro' | 'claro';
  daltonico: boolean;
  aoMudarAbrangencia: (abr: string) => void;
  aoMudarRegiao: (reg: string | null) => void;
  /** cidades escolhidas no estado (?cids=), vistas juntas como uma região */
  cidadesEscolhidas?: { nome: string; qtd: number } | null;
  aoEscolherMunicipio: (m: Municipio) => void;
  aoAlternarTema: () => void;
  aoAlternarDaltonico: () => void;
  nivel: Nivel;
  /** nome da cidade aberta (visão da cidade) */
  cidade: string | null;
  /** código IBGE da cidade aberta (locais por cidade, ADR 0110) */
  cidadeIbge?: string | null;
  /** ausente quando a UF é uma cidade só (DF): não há estado para voltar */
  aoFecharCidade?: () => void;
  aoMudarNivel: (n: Nivel) => void;
  /** locais de votação da cidade aberta ou da região vista por locais (busca por local) */
  locaisDaCidade: Local[] | null;
  aoEscolherLocal: (id: string) => void;
  /** exterior: país (código numérico) ou cidade (código do TSE) */
  aoEscolherExterior: (id: string) => void;
  /** "somar vários": cada toque no mapa ou na busca põe ou tira da soma (no celular não há shift) */
  modoSoma: boolean;
  aoAlternarSoma?: () => void;
  /** mapa pintado pela quantidade de eleitores (mais escuro = mais eleitores) */
  mapaEleitores?: boolean;
  /** só o vencedor, sem degradê (ADR 0129) */
  soVencedor?: boolean;
  mapaParcial?: boolean;
  aoAlternarVencedor?: () => void;
  aoAlternarEleitores?: () => void;
  soUrbano?: boolean;
  /** a opção vale para a cidade aberta (destaca a área urbana dela) */
  urbanoCidade?: boolean;
  aoAlternarUrbano?: () => void;
  /** bairros sem local de votação juntos do vizinho com resultado (ADR 0089) */
  unirBairros?: boolean;
  aoAlternarUnir?: () => void;
  /** candidatos impugnados com os votos contados (ADR 0088) */
  contarImpugnados?: boolean;
  aoAlternarImpugnados?: () => void;
  /** Brasil: mapa por município ou por estado (fixo: o ano só tem resultado por estado) */
  detalheEstado?: { ativo: boolean; fixo: boolean; aoMudar: (porEstado: boolean) => void } | null;
}

const NIVEIS_ESTADO: { n: Nivel; rotulo: string }[] = [
  { n: 'municipios', rotulo: 'Municípios' },
  { n: 'zonas', rotulo: 'Zonas' },
];
const NIVEIS_CIDADE: { n: Nivel; rotulo: string }[] = [
  { n: 'zonas', rotulo: 'Zonas' },
  { n: 'bairros', rotulo: 'Bairros' },
  { n: 'locais', rotulo: 'Locais' },
];
/** com uma micro ou mesorregião escolhida, o estado também pode ser visto por locais de votação da região */
const NIVEIS_REGIAO: { n: Nivel; rotulo: string }[] = [...NIVEIS_ESTADO, { n: 'locais', rotulo: 'Locais' }];
/** região ou cidades escolhidas: também por bairros */
const NIVEIS_REGIAO_BAIRROS: { n: Nivel; rotulo: string }[] = [...NIVEIS_ESTADO, { n: 'bairros', rotulo: 'Bairros' }, { n: 'locais', rotulo: 'Locais' }];
const DICA_CIDADE: Record<string, string> = {
  zonas: 'Zonas eleitorais dentro da cidade. Clique numa zona para ver o resultado dela.',
  bairros: 'Bairros com área vêm do IBGE; os demais, do cadastro do TSE, aparecem como círculos.',
  locais: 'Cada área é a região atendida por um local de votação (Atlas Eleitoral 2026). Clique para ver o resultado dele.',
};
const UNIDADE: Record<Nivel, string> = { municipios: 'no município', zonas: 'na zona', bairros: 'no bairro', locais: 'no local' };

const ANOS_NO_AR = ELEICOES.filter((e) => e.disponivel).map((e) => e.ano).sort((a, b) => b - a);
const UFS_ORDENADAS = Object.entries(UFS).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));


function Filtros(p: Props) {
  const idAbr = useId();
  const idReg = useId();
  const itensMunicipios = useMemo<ItemBusca[] | null>(
    () => p.municipios?.filter((m) => m.uf !== 'zz').map((m) => ({ id: m.ibge, nome: titulo(m.nome), detalhe: m.uf.toUpperCase(), chave: semAcento(m.nome), uf: m.uf })) ?? null,
    [p.municipios],
  );
  // exterior: países e cidades
  const itensExterior = useMemo<ItemBusca[] | null>(() => {
    if (p.abr !== 'exterior' || !p.municipios) return null;
    const ext = p.municipios.filter((m) => m.uf === 'zz');
    const paises = new Map<string, string>();
    for (const m of ext) if (m.paisNum && m.nomePais) paises.set(m.paisNum, m.nomePais);
    return [
      ...[...paises].map(([id, nome]) => ({ id, nome, detalhe: 'País', chave: semAcento(nome) })),
      ...ext.map((m) => ({ id: m.tse, nome: titulo(m.nome), detalhe: m.nomePais ?? '', chave: semAcento(m.nome), extra: semAcento(m.nomePais ?? '') })),
    ];
  }, [p.abr, p.municipios]);
  const itensLocais = useMemo<ItemBusca[] | null>(
    () => p.locaisDaCidade?.map((l) => ({
      id: l.id,
      nome: titulo(l.nome),
      detalhe: `Zona ${l.zona}${l.bairro ? ` · ${titulo(l.bairro)}` : ''}`,
      chave: semAcento(l.nome),
      extra: semAcento(l.bairro),
    })) ?? null,
    [p.locaisDaCidade],
  );

  // meso e microrregiões (IBGE 1989), regiões intermediárias, imediatas e metropolitanas (IBGE) presentes na malha da UF
  // (nos anos antigos, cada município da época entra pela sede, que é o código dele na malha)
  const opcoesRegiao = useMemo(() => {
    if (!p.malha || !p.regioes || p.abr === 'br' || p.abr === 'exterior') return null;
    const { regioes, municipios } = p.regioes;
    const por: Record<TipoRegiao, Set<string>> = { meso: new Set(), micro: new Set(), intermediaria: new Set(), imediata: new Set(), metropolitana: new Set() };
    for (const f of p.malha.municipios.features) {
      for (const c of municipios[String((f.properties as { id?: string } | null)?.id ?? f.id)] ?? []) {
        const r = regioes[c];
        if (!r) continue;
        por[r.tipo].add(c);
        if (r.pai && regioes[r.pai]) por[regioes[r.pai].tipo].add(r.pai);
      }
    }
    if (!por.imediata.size && !por.micro.size) return null;
    const nome = (c: string) => regioes[c]?.nome ?? c;
    const ord = (s: Set<string>) => [...s].sort((a, b) => nome(a).localeCompare(nome(b), 'pt-BR')).map((c) => ({ c, nome: nome(c) }));
    return { mesos: ord(por.meso), micros: ord(por.micro), intermediarias: ord(por.intermediaria), imediatas: ord(por.imediata), metropolitanas: ord(por.metropolitana) };
  }, [p.malha, p.regioes, p.abr]);
  // no Brasil: grandes regiões, uma ou várias (ex.: Sul e Sudeste)
  // no exterior: continentes e regiões do mundo, do mesmo jeito
  const exterior = p.abr === 'exterior';
  const gruposRegiao: { s: string; nome: string }[] = exterior ? CONTINENTES : REGIOES_PAIS;
  const pais: { s: string }[] | null = exterior ? continentesDe(p.regiaoSelecionada) : regioesDoPais(p.regiaoSelecionada);
  const alternarRegiaoPais = (s: string) => {
    const atual = new Set(pais?.map((r) => r.s) ?? []);
    if (atual.has(s)) atual.delete(s); else atual.add(s);
    const l = gruposRegiao.filter((r) => atual.has(r.s)).map((r) => r.s);
    p.aoMudarRegiao(l.length && l.length < gruposRegiao.length ? l.join(',') : null);
  };
  const comRegiao = !!(p.regiaoSelecionada || p.cidadesEscolhidas) && !p.cidade && temLocais(p.ano, p.cargo.slug, p.abr) && !p.cargo.municipal;
  // eleição municipal: no estado só municípios; zonas, bairros e locais na visão da cidade
  // estado (com ou sem região): Municípios | Zonas | Locais nos anos com locais de votação (ADR 0025)
  // eleição antiga de uma cidade (ADR 0099, 0100): só os níveis da fonte; "Bairros" são os distritos da época
  const historica = cidadeHistorica(p.ano, p.cargo.slug, p.abr);
  // cargo municipal: só os estados das cidades do ano; UF extinta (Guanabara) com cidade no ano e cargo: entra na lista
  // eleição suplementar (ADR 0123): só a UF dela, como as cidades das eleições municipais antigas
  const sup = suplementar(p.ano, p.cargo.slug);
  const ufsHistoricas = sup ? [sup.uf] : cidadesHistoricas(p.ano, p.cargo.slug).map((h) => h.uf);
  const soUfsHistoricas = (p.cargo.municipal || !!sup) && ufsHistoricas.length > 0;
  const extintas = Object.entries(UFS_EXTINTAS).filter(([uf]) => ufsHistoricas.includes(uf));
  const niveis = p.cidade && historica ? NIVEIS_CIDADE.filter((x) => (historica.niveis as Nivel[]).includes(x.n)).map((x) => (x.n === 'bairros' ? { ...x, rotulo: 'Distritos' } : x))
    : p.cidade ? NIVEIS_CIDADE.filter((x) => x.n === 'zonas' || temLocais(p.ano, p.cargo.slug, p.abr, p.cidadeIbge)) : p.cargo.municipal ? [] : temLocais(p.ano, p.cargo.slug, p.abr) ? (comRegiao ? NIVEIS_REGIAO_BAIRROS : NIVEIS_REGIAO) : NIVEIS_ESTADO;

  return (
    <aside className="filtros" aria-label="Filtros">
      <div className="bloco-marca">
        <Link href="/" className="marca" aria-label="Sigoli.TSE, página inicial">
          <b>Sigoli</b><span>.TSE</span>
        </Link>
        <p className="marca-sub">Eleições {p.ano}, {p.detalheEstado?.fixo ? 'estado por estado' : 'município por município'}</p>
      </div>
      <SeletorPais atual="brasil" />

      {ANOS_NO_AR.length > 1 ? (
        <div className="campo campo-ano">
          <span className="campo-rotulo" id="rot-ano">Eleição</span>
          <SeletorAno ano={p.ano} anos={ANOS_NO_AR} hrefAno={p.hrefAno} municipal={!!p.cargo.municipal} />
        </div>
      ) : null}

      <div className="campo campo-onde">
        <label htmlFor={idAbr}>Onde</label>
        <select id={idAbr} className="select" value={p.abr.includes('+') ? 'br' : p.abr} onChange={(e) => p.aoMudarAbrangencia(e.target.value)}>
          {soUfsHistoricas ? null : <option value="br">Brasil</option>}
          {[...UFS_ORDENADAS, ...extintas].sort((a, b) => a[1].localeCompare(b[1], 'pt')).filter(([uf]) => abrangenciaValida(uf, p.cargo) && !p.detalheEstado?.fixo && (!soUfsHistoricas || ufsHistoricas.includes(uf))).map(([uf, nome]) => <option key={uf} value={uf}>{nome}</option>)}
          {p.cargo.slug === 'presidente' && !p.detalheEstado?.fixo ? <option value="exterior">Exterior</option> : null}
        </select>
        {p.estadosJuntos ? (
          <SeletorEstados rotulo="Vários estados juntos" nivelFino={p.estadosJuntos.nivelFino}
            itens={UFS_ORDENADAS.map(([uf, nome]) => [uf, nome] as [string, string])}
            valor={p.estadosJuntos.valor} aoAplicar={p.estadosJuntos.aoAplicar} />
        ) : null}
      </div>

      {p.detalheEstado ? (
        <div className="campo campo-nivel">
          <span className="campo-rotulo" id="rot-detalhe">Ver por</span>
          {p.detalheEstado.fixo ? null : (
            <div className="segmentado nivel" role="group" aria-labelledby="rot-detalhe">
              <button type="button" aria-pressed={!p.detalheEstado.ativo} onClick={() => p.detalheEstado!.aoMudar(false)}>Municípios</button>
              <button type="button" aria-pressed={p.detalheEstado.ativo} onClick={() => p.detalheEstado!.aoMudar(true)}>Estados</button>
            </div>
          )}
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {p.detalheEstado.fixo
              ? 'Esta eleição só tem o resultado por estado. Cada estado tem a cor de quem venceu nele; clique num estado para ver o resultado dele.'
              : p.detalheEstado.ativo
                ? `Cada estado tem a cor de quem venceu nele${p.cargo.federal ? '; clique num estado para ver o resultado dele' : '; clique num estado para abri-lo'}. Bom para os anos em que nem todo município tem resultado.`
                : 'Em Estados, o mapa mostra o resultado de cada estado inteiro.'}
          </p>
        </div>
      ) : null}

      {p.abr !== 'br' && p.abr !== 'exterior' && (temZonas(p.ano, p.cargo.slug, p.abr) || (p.cidade && historica)) ? (
        <div className="campo campo-nivel">
          {p.cidade ? (
            <div className="cidade-aberta">
              <span className="campo-rotulo">Cidade</span>
              <strong>{p.cidade}</strong>
              {p.aoFecharCidade ? <button type="button" className="link-botao" onClick={p.aoFecharCidade}>Voltar ao estado</button> : null}
            </div>
          ) : null}
          {niveis.length ? (
            <>
              <span className="campo-rotulo" id="rot-nivel">Ver por</span>
              <div className="segmentado nivel" role="group" aria-labelledby="rot-nivel">
                {niveis.map(({ n, rotulo }) => (
                  <button key={n} aria-pressed={p.nivel === n} onClick={() => p.aoMudarNivel(n)}>{rotulo}</button>
                ))}
              </div>
            </>
          ) : null}
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {p.cidade && historica ? (p.nivel === 'zonas'
              ? `Zonas eleitorais de ${p.ano}${historica.uf === 'gb' ? ' (a Guanabara era só a cidade do Rio)' : ''}. Clique numa zona para ver o resultado e o que ela reunia.`
              : p.ano <= 1961
                ? `Distritos e subdistritos de ${p.ano}, na malha da época (acervo, Politicando o Brasil). Clique numa área para ver o resultado.`
                : `Distritos e subdistritos de ${p.ano}, desenhados com os distritos atuais do IBGE (os que caem no mesmo distrito aparecem somados). Clique numa área para ver o resultado.`)
              : p.cidade ? DICA_CIDADE[p.nivel]
              : comRegiao && p.nivel === 'locais' ? `Todos os locais de votação ${p.cidadesEscolhidas ? 'das cidades escolhidas' : 'da região'} num mapa só. Clique num local para ver o resultado dele.`
              : comRegiao && p.nivel === 'bairros' ? `Os bairros ${p.cidadesEscolhidas ? 'das cidades escolhidas' : 'da região'} num mapa só. Escolha um ou mais bairros (shift + clique soma) para ver só os locais de votação deles.`
              : p.nivel === 'locais' ? 'Todos os locais de votação do estado num mapa só (pode demorar um pouco para carregar). Escolha uma região para ver só a dela.'
              : p.nivel === 'zonas' ? 'Cada zona conta numa cidade só: a cidade com uma zona aparece inteira; a com várias, dividida por zona. Escolha uma região (ex.: a metropolitana) para ver só a dela.'
              : comRegiao ? `Em Bairros e Locais, ${p.cidadesEscolhidas ? 'as cidades escolhidas aparecem' : 'a região inteira aparece'} por bairro ou local de votação. Dois cliques num município abrem só ele.`
              : p.cargo.municipal ? `Cada município tem a cor do partido ${p.cargo.slug === 'vereador' ? 'mais votado para vereador' : `do candidato a ${p.cargo.nome.toLowerCase()} mais votado`}. Dois cliques abrem a cidade, com zonas, bairros e locais de votação.`
              : `Dois cliques num município abrem as zonas, os bairros e os locais de votação dele.${temLocais(p.ano, p.cargo.slug, p.abr) ? ' Somando duas ou mais cidades, o painel oferece vê-las juntas por bairros ou por locais.' : ''}`}
            {' '}Shift + clique soma várias áreas.
          </p>
        </div>
      ) : null}

      {opcoesRegiao && !p.cidade ? (
        <div className="campo campo-regiao">
          <label htmlFor={idReg}>Região</label>
          <select id={idReg} className="select" value={p.cidadesEscolhidas ? '__cids' : p.regiaoSelecionada ?? ''} onChange={(e) => e.target.value !== '__cids' && p.aoMudarRegiao(e.target.value || null)}>
            <option value="">Estado inteiro</option>
            {p.cidadesEscolhidas ? <option value="__cids">{`Cidades escolhidas (${p.cidadesEscolhidas.qtd}): ${p.cidadesEscolhidas.nome}`}</option> : null}
            <optgroup label="Mesorregiões (IBGE 1989)">
              {opcoesRegiao.mesos.map((r) => <option key={r.c} value={r.c}>{r.nome}</option>)}
            </optgroup>
            <optgroup label="Microrregiões (IBGE 1989)">
              {opcoesRegiao.micros.map((r) => <option key={r.c} value={r.c}>{r.nome}</option>)}
            </optgroup>
            <optgroup label="Regiões intermediárias">
              {opcoesRegiao.intermediarias.map((r) => <option key={r.c} value={r.c}>{r.nome}</option>)}
            </optgroup>
            <optgroup label="Regiões imediatas">
              {opcoesRegiao.imediatas.map((r) => <option key={r.c} value={r.c}>{r.nome}</option>)}
            </optgroup>
            {opcoesRegiao.metropolitanas.length ? (
              <optgroup label="Regiões metropolitanas">
                {opcoesRegiao.metropolitanas.map((r) => <option key={r.c} value={r.c}>{r.nome}</option>)}
              </optgroup>
            ) : null}
          </select>
        </div>
      ) : null}

      {p.regioesPais ? (
        <div className="campo campo-regiao-pais">
          <span className="campo-rotulo">{exterior ? 'Continentes e regiões' : 'Regiões do país'}</span>
          <div className="segmentado anos" role="group" aria-label={exterior ? 'Continentes e regiões' : 'Regiões do país'}>
            {gruposRegiao.map((r) => (
              <button key={r.s} type="button" aria-pressed={!!pais?.some((x) => x.s === r.s)} onClick={() => alternarRegiaoPais(r.s)}>
                {r.nome}
              </button>
            ))}
          </div>
          <p className="dica">{exterior ? 'Escolha um ou mais (ex.: Europa e América do Norte) para somar só eles.' : 'Escolha uma ou mais (ex.: Sul e Sudeste) para somar só elas.'}</p>
        </div>
      ) : null}

      {p.locaisDaCidade ? (
        <Busca
          rotulo="Buscar local de votação"
          placeholder="Nome da escola ou bairro"
          itens={itensLocais}
          vazio={p.cidade ? 'Nenhum local de votação com esse nome nesta cidade' : 'Nenhum local de votação com esse nome nesta região'}
          aoEscolher={p.aoEscolherLocal}
          classe="busca-local"
        />
      ) : null}

      {p.abr === 'exterior' ? (
        <Busca
          rotulo="Buscar país ou cidade"
          placeholder="Ex.: Portugal, Boston"
          itens={itensExterior}
          vazio="Nenhum país ou cidade com esse nome"
          classe="busca-municipio"
          aoEscolher={p.aoEscolherExterior}
        />
      ) : null}

      {p.aoAlternarUrbano ? (
        <label className="campo soma-varios">
          <input type="checkbox" checked={!!p.soUrbano} onChange={p.aoAlternarUrbano} />
          <span>Só a área urbana {p.urbanoCidade
            ? <small>mostra só a parte urbana da cidade (setores urbanos do Censo 2022 do IBGE, via DataCross), sem a zona rural; o painel continua somando a cidade inteira</small>
            : <small>pinta só a mancha urbana de cada município (setores urbanos do Censo 2022 do IBGE, via DataCross); o resto do município fica em branco</small>}</span>
        </label>
      ) : null}

      {p.aoAlternarVencedor ? (
        <label className="campo soma-varios">
          <input type="checkbox" checked={!!p.soVencedor} onChange={p.aoAlternarVencedor} />
          <span>Só o vencedor <small>{p.mapaParcial
            ? 'cor cheia de quem venceu, sem o degradê da porcentagem: deixa iguais os lugares com e sem a porcentagem (este mapa é parcial)'
            : 'cor cheia de quem venceu em cada lugar, sem o degradê da porcentagem'}</small></span>
        </label>
      ) : null}

      {p.aoAlternarEleitores ? (
        <label className="campo soma-varios">
          <input type="checkbox" checked={!!p.mapaEleitores} onChange={p.aoAlternarEleitores} />
          <span>Mapa por eleitores <small>mais escuro onde há mais eleitores (pelo eleitorado de cada {p.cidade ? 'zona, bairro ou local' : 'município ou local'})</small></span>
        </label>
      ) : null}

      {p.aoAlternarImpugnados ? (
        <label className="campo soma-varios">
          <input type="checkbox" checked={!!p.contarImpugnados} onChange={p.aoAlternarImpugnados} />
          <span>Contar os candidatos impugnados <small>os votos anulados de candidaturas indeferidas entram nos válidos, só para comparação (o resultado oficial não os conta)</small></span>
        </label>
      ) : null}

      {p.aoAlternarUnir ? (
        <label className="campo soma-varios">
          <input type="checkbox" checked={!!p.unirBairros} onChange={p.aoAlternarUnir} />
          <span>Unir bairros sem local de votação <small>cada bairro sem local junta-se ao vizinho com resultado com quem divide a maior divisa (em vez de ficar cinza)</small></span>
        </label>
      ) : null}

      {p.aoAlternarSoma ? (
        <label className="campo soma-varios">
          <input type="checkbox" checked={p.modoSoma} onChange={p.aoAlternarSoma} />
          <span>Somar vários <small>{p.abr === 'exterior' ? 'países ou cidades' : p.cidade ? 'zonas, bairros ou locais' : 'municípios ou locais'}: cada toque põe ou tira da soma (no computador, shift + clique)</small></span>
        </label>
      ) : null}

      {p.abr !== 'exterior' ? (
        <Busca
          rotulo="Buscar município"
          placeholder="Ex.: São Gonçalo RJ"
          itens={itensMunicipios}
          vazio="Nenhum município com esse nome"
          filtroUf
          classe="busca-municipio"
          aoEscolher={(ibge) => { const m = p.municipios?.find((x) => x.ibge === ibge); if (m) p.aoEscolherMunicipio(m); }}
        />
      ) : null}

      {p.legenda.length ? (
        <div className="campo legenda-bloco">
          <span className="campo-rotulo">{p.abr === 'exterior' ? (p.modoCalor ? '% de votos no país' : 'Vencedor no país') : p.modoCalor ? `% de votos ${UNIDADE[p.nivel]}` : `Vencedor ${UNIDADE[p.nivel]}`}</span>
          <div className="legenda">
            {(p.modoCalor ? p.legenda.slice(0, 0) : p.legenda).map((l) => (
              <div key={l.rotulo} className="legenda-item">
                <i style={{ background: l.faixas['50'] }} />
                <span>{l.rotulo.includes('(') ? titulo(l.rotulo.split(' (')[0]) + ' (' + l.rotulo.split(' (')[1] : l.rotulo}</span>
              </div>
            ))}
          </div>
          {p.modoCalor && p.escalaFoco ? (
            <div className="legenda-item"><i style={{ background: p.escalaFoco.faixas['50'] }} /><span>{p.escalaFoco.chave.startsWith('c') ? titulo(p.escalaFoco.nome) : p.escalaFoco.nome}</span></div>
          ) : null}
          {p.legenda[0] ? (
            <div>
              <div className="escala" aria-hidden>
                {FAIXAS_LEGENDA.map((k) => <i key={k} style={{ background: (p.modoCalor && p.escalaFoco ? p.escalaFoco.faixas : p.legenda[0].faixas)[k] }} />)}
              </div>
              <div className="escala-rotulos"><span>10%</span><span>50%</span><span>100%</span></div>
              <p className="marca-sub" style={{ marginTop: 6 }}>
                {p.modoCalor ? 'Quanto mais escuro, maior a votação.' : 'Tom mais escuro: vitória mais folgada.'}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <a className="autor-mini" href="/#t-autor">
        <img src="/autor-96.webp" alt="" width={32} height={32} />
        <span>por <strong>Matheus Sigoli</strong></span>
      </a>
      <BotaoApoie />

      <div className="preferencias">
        <div className="alternador">
          <span id="rot-tema">Tema claro</span>
          <button role="switch" aria-checked={p.tema === 'claro'} aria-labelledby="rot-tema" onClick={p.aoAlternarTema} />
        </div>
        <div className="alternador">
          <span id="rot-dalt">Cores para daltonismo</span>
          <button role="switch" aria-checked={p.daltonico} aria-labelledby="rot-dalt" onClick={p.aoAlternarDaltonico} />
        </div>
      </div>
    </aside>
  );
}

export interface ItemBusca { id: string; nome: string; detalhe: string; chave: string; /** texto extra que também casa (ex.: bairro) */ extra?: string; uf?: string }

const ordenarPorNome = (a: ItemBusca, b: ItemBusca) => a.nome.localeCompare(b.nome, 'pt-BR') || a.detalhe.localeCompare(b.detalhe, 'pt-BR');

/**
 * Campo de busca com lista rolável: exatos primeiro, depois os que começam com o termo, os que contêm
 * e, por fim, os que casam só pelo texto extra. Com `filtroUf`, a UF no fim filtra o estado ("sao goncalo rj").
 */
export function Busca({ rotulo, placeholder, itens, vazio, filtroUf, aoEscolher, classe }: {
  rotulo: string; placeholder: string; itens: ItemBusca[] | null; vazio: string; filtroUf?: boolean; aoEscolher: (id: string) => void; classe?: string;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [aberta, setAberta] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const termo = useDeferredValue(texto);
  const entrada = useRef<HTMLInputElement>(null);

  const achados = useMemo(() => {
    let q = semAcento(termo.trim());
    let uf: string | null = null;
    if (filtroUf) {
      const m = q.match(/^(.*\S)(?:\s+|\s*[-(,/]\s*)\(?([a-z]{2})\)?$/);
      if (m && m[2] in UFS && m[1].length >= 2) { q = m[1].replace(/[-(,/]\s*$/, '').trim(); uf = m[2]; }
    }
    if (q.length < 2) return [];
    const exato: ItemBusca[] = [], comeca: ItemBusca[] = [], contem: ItemBusca[] = [], pelaExtra: ItemBusca[] = [];
    for (const it of itens ?? []) {
      if (uf && it.uf !== uf) continue;
      if (it.chave === q) exato.push(it);
      else if (it.chave.startsWith(q)) comeca.push(it);
      else if (it.chave.includes(q)) contem.push(it);
      else if (it.extra?.includes(q)) pelaExtra.push(it);
    }
    return [...exato.sort(ordenarPorNome), ...comeca.sort(ordenarPorNome), ...contem.sort(ordenarPorNome), ...pelaExtra.sort(ordenarPorNome)].slice(0, 200);
  }, [termo, itens, filtroUf]);
  const lista = useRef<HTMLUListElement>(null);
  // setas do teclado: mantém a opção ativa visível na lista rolável
  useEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [ativo]);

  const escolher = (it: ItemBusca) => {
    aoEscolher(it.id);
    setTexto('');
    setAberta(false);
    entrada.current?.blur();
  };

  return (
    <div className={`campo busca ${classe ?? ''}`}>
      <label htmlFor={id}>{rotulo}</label>
      <input
        ref={entrada}
        id={id}
        className="entrada"
        type="search"
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        role="combobox"
        aria-expanded={aberta && achados.length > 0}
        aria-controls={`${id}-lista`}
        aria-activedescendant={achados[ativo] ? `${id}-${achados[ativo].id}` : undefined}
        value={texto}
        onChange={(e) => { setTexto(e.target.value); setAberta(true); setAtivo(0); }}
        onFocus={() => setAberta(true)}
        onBlur={() => setTimeout(() => setAberta(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo((a) => Math.min(a + 1, achados.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && achados[ativo]) { e.preventDefault(); escolher(achados[ativo]); }
          else if (e.key === 'Escape') setAberta(false);
        }}
      />
      {aberta && achados.length ? (
        <ul ref={lista} className="busca-lista" id={`${id}-lista`} role="listbox" aria-label={`${achados.length} resultados`}>
          {achados.map((it, i) => (
            <li
              key={it.id}
              id={`${id}-${it.id}`}
              role="option"
              aria-selected={i === ativo}
              onMouseDown={(e) => { e.preventDefault(); escolher(it); }}
            >
              <span>{it.nome}</span>
              <small>{it.detalhe}</small>
            </li>
          ))}
        </ul>
      ) : aberta && termo.trim().length >= 2 && itens ? (
        <ul className="busca-lista" role="listbox" aria-label="Nenhum resultado">
          <li aria-disabled="true"><span>{vazio}</span></li>
        </ul>
      ) : null}
    </div>
  );
}

export default memo(Filtros);
