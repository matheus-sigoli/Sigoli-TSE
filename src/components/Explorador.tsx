'use client';
/**
 * Tela principal: filtros | mapa | painel.
 * Estado na URL: caminho = /{ano}/{abr}/{cargo}; busca = ?t=2&mun=3550308&reg=350001&foco=c:1&nivel=zonas
 * Visão da cidade: `cid` é a cidade (IBGE), `nivel` = zonas|bairros|locais e `mun` a unidade selecionada.
 */
import dynamic from 'next/dynamic';
import { SEM_ELEICAO_GOVERNADOR } from '@/lib/semEleicao';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import {
  abrangenciaValida, cargoPorSlug, nomeAbrangencia, rotaDe, turnoDisponivel,
  type ArquivoResultado, type CargoSlug, type Turno,
} from '@/lib/dominio';
import { pct, titulo, votos } from '@/lib/formato';
import {
  ArquivoAusente, lerNivel, naRegiao, useMalhaEstados, NOME_TIPO_REGIAO, nomeRegioesPais, regioesDoPais, continentesDe, continenteDe, nomeLista, useBairros, useLocais, useMalha, useMalhaCidade, useMalhaRegiao, useMunicipios, useRegioes, useResultado,
  type Local, type Nivel, type NivelArquivo,
} from '@/lib/dados';
import { agruparLocais, calcularVisao, CODIGO_UF, ufDoIbge, type Foco } from '@/lib/resultados';
import { definirAnoCores, definirCoresEscolhidas, SEM_ELEICAO } from '@/lib/cores';
import { capitalDoEstado, capitalDoPais } from '@/lib/capitais';
import { montarCsv } from '@/lib/exportar';
import { ELEICOES, fonteDoAno, soEstados, temCargo, temLocais, temZonas } from '@/lib/anos';
import Filtros from './Filtros';
import Painel from './Painel';
import Carregando from './Carregando';

// O mapa (SVG, ADR 0010) só entra no navegador: depende do tamanho da janela.
const Mapa = dynamic(() => import('./Mapa'), { ssr: false, loading: () => <div className="mapa-canvas" /> });

/** sigla da UF → código do IBGE (o 1º dígito é a grande região) */
const CODIGO_DA_UF: Record<string, string> = {
  ...Object.fromEntries(Object.entries(CODIGO_UF).map(([c, uf]) => [uf, c])),
  // unidades que não existem mais: Guanabara, territórios de Ponta Porã e do Iguaçu, Fernando de Noronha
  gb: '33', pp: '50', ig: '41', fn: '26',
};

function lerFoco(s: string | null): Foco {
  const m = s?.match(/^(c|p):(\d+)$/);
  return m ? { tipo: m[1] as 'c' | 'p', idx: Number(m[2]) } : null;
}

export default function Explorador({ ano, abr, cargo: cargoSlug }: { ano: number; abr: string; cargo: CargoSlug }) {
  const cargo = cargoPorSlug(cargoSlug)!;
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  const [, iniciarTransicao] = useTransition();

  const turnoPedido = (Number(params.get('t')) === 2 ? 2 : 1) as Turno;
  // eleição municipal: o 2º turno de Prefeito é por cidade (?cid=)
  const cidPedida = params.get('cid');
  const turno: Turno = turnoDisponivel(cargo, abr, turnoPedido, ano, cargo.municipal ? cidPedida : null) ? turnoPedido : 1;
  // seleção: uma unidade (?mun=id) ou várias somadas com shift + clique (?mun=id1,id2,...)
  const munParam = params.get('mun');
  const selecao = useMemo(() => (munParam ? munParam.split(',').filter(Boolean) : []), [munParam]);
  const mun = selecao.length === 1 ? selecao[0] : null;
  const multi = selecao.length > 1;
  // "Somar vários": no celular não há shift; com o modo ligado, cada toque põe ou tira a unidade da soma
  const [modoSoma, setModoSoma] = useState(false);
  const reg = params.get('reg');
  const foco = lerFoco(params.get('foco'));
  const focoSoVitorias = params.get('fv') === '1';
  // visão da cidade (duplo clique num município): ?cid={ibge}&nivel=zonas|bairros|locais
  // o DF é um município só (Brasília): abre direto na visão da cidade, com as zonas do DF.svg (ADR 0013)
  const CIDADE_UNICA: Record<string, string> = { df: '5300108' };
  const cidadeUnica = CIDADE_UNICA[abr] ?? null;
  // ano sem zonas: só municípios, sem visão da cidade (1994: zonas só no Presidente, nas 17 UFs da votação por seção)
  const comZonas = temZonas(ano, cargoSlug, abr);
  const cid = abr !== 'br' && abr !== 'exterior' && comZonas ? params.get('cid') ?? cidadeUnica : null;
  const nivelUrl = lerNivel(params.get('nivel'), abr, !!cid, !cid && comZonas);
  // ano sem locais (1998): a cidade abre por zonas (sem locais, sem bairros)
  // eleição municipal: no estado só há municípios (zonas, bairros e locais ficam na visão da cidade, arquivo da cidade)
  const nivel: Nivel = !comZonas || (cargo.municipal && !cid) ? 'municipios' : (nivelUrl === 'locais' || nivelUrl === 'bairros') && !temLocais(ano) ? (cid ? 'zonas' : 'municipios') : nivelUrl;
  // micro ou mesorregião vista por locais de votação: os locais de todas as cidades dela num mapa só
  // locais de votação sem a cidade aberta: o estado inteiro ou a região escolhida (ADR 0025)
  const regiaoLocais = !cid && nivel === 'locais' && abr !== 'br' && abr !== 'exterior';
  // Brasil por estado (?det=uf): uma área por UF, com o resultado do estado inteiro (anos antigos, sem todos os
  // municípios; ou anos só com o resultado por estado, `soEstados`)
  const soUf = soEstados(ano);
  const porEstado = abr === 'br' && !cargo.municipal && (soUf || params.get('det') === 'uf');

  // preferências (o script do <head> já aplicou no <html>)
  const [daltonico, setDaltonico] = useState(false);
  const [tema, setTema] = useState<'escuro' | 'claro'>('escuro');
  // cores de partido escolhidas pelo usuário (seletor no painel): sigla canônica → 10 faixas
  const [coresEscolhidas, setCoresEscolhidas] = useState<Record<string, string[]>>({});
  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem('sigoli:cores') || '{}');
      if (salvo && typeof salvo === 'object') setCoresEscolhidas(salvo);
    } catch {}
  }, []);
  const escolherCor = useCallback((chave: string, faixas: string[] | null) => {
    setCoresEscolhidas((atual) => {
      const novo = { ...atual };
      if (faixas) novo[chave] = faixas;
      else delete novo[chave];
      try { localStorage.setItem('sigoli:cores', JSON.stringify(novo)); } catch {}
      return novo;
    });
  }, []);
  const restaurarCores = useCallback(() => {
    setCoresEscolhidas({});
    try { localStorage.removeItem('sigoli:cores'); } catch {}
  }, []);
  useEffect(() => {
    setDaltonico(document.documentElement.dataset.daltonico === '1');
    setTema(document.documentElement.dataset.theme === 'claro' ? 'claro' : 'escuro');
  }, []);
  const alternarTema = useCallback(() => {
    setTema((t) => {
      const novo = t === 'claro' ? 'escuro' : 'claro';
      document.documentElement.dataset.theme = novo;
      try { localStorage.setItem('sigoli:tema', novo); } catch {}
      return novo;
    });
  }, []);
  const alternarDaltonico = useCallback(() => {
    setDaltonico((d) => {
      const novo = !d;
      if (novo) document.documentElement.dataset.daltonico = '1';
      else delete document.documentElement.dataset.daltonico;
      try { localStorage.setItem('sigoli:daltonico', novo ? '1' : '0'); } catch {}
      return novo;
    });
  }, []);

  // ---- navegação: mantém o turno, limpa seleção quando muda o recorte
  const atualizarBusca = useCallback(
    (mudancas: Record<string, string | null>) => {
      const p = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(mudancas)) (v === null ? p.delete(k) : p.set(k, v));
      const q = p.toString();
      iniciarTransicao(() => router.replace(q ? `${caminho}?${q}` : caminho, { scroll: false }));
    },
    [params, caminho, router],
  );
  const irPara = useCallback(
    (novaAbr: string, novoCargo: CargoSlug = cargoSlug, extra: Record<string, string> = {}) => {
      const p = new URLSearchParams();
      if (turno === 2) p.set('t', '2');
      // zonas do estado continuam ao trocar de UF
      if ((nivel === 'zonas' || nivel === 'locais') && !cid && novaAbr !== 'br' && novaAbr !== 'exterior' && !extra.mun && !extra.cid) p.set('nivel', nivel);
      for (const [k, v] of Object.entries(extra)) p.set(k, v);
      const q = p.toString();
      iniciarTransicao(() => router.push(`${rotaDe(novaAbr, novoCargo, ano)}${q ? `?${q}` : ''}`, { scroll: false }));
    },
    [cargoSlug, turno, router, nivel, cid, ano],
  );
  const hrefCargo = useCallback(
    (c: CargoSlug) => {
      const destino = cargoPorSlug(c)!;
      const a = abr === 'exterior' && c !== 'presidente' ? 'br' : abr;
      const p = new URLSearchParams();
      if (turno === 2 && turnoDisponivel(destino, a, 2, ano)) p.set('t', '2');
      if (cid && a === abr) p.set('cid', cid);
      if (porEstado && a === 'br' && !soUf) p.set('det', 'uf');
      if (nivel !== 'municipios' && a === abr) p.set('nivel', nivel);
      const q = p.toString();
      return `${rotaDe(a, c, ano)}${q ? `?${q}` : ''}`;
    },
    [abr, turno, nivel, cid, ano, porEstado, soUf],
  );
  // outro ano: mesmo cargo, lugar e nível; a seleção (mun, foco) é do arquivo do ano e fica para trás
  const hrefAno = useCallback(
    (outro: number) => {
      const p = new URLSearchParams();
      if (turno === 2 && turnoDisponivel(cargo, abr, 2, outro)) p.set('t', '2');
      if (cid && cid !== cidadeUnica) p.set('cid', cid);
      if (nivel !== 'municipios') p.set('nivel', nivel);
      if (porEstado && !soUf) p.set('det', 'uf');
      const q = p.toString();
      // ano só por estado: sempre o Brasil, no mesmo cargo se o ano tiver, senão no primeiro cargo dele
      if (soEstados(outro)) {
        const so = temCargo(outro, cargoSlug) ? cargoSlug : (ELEICOES.find((e) => e.ano === outro)?.soCargos?.[0] ?? 'presidente');
        return rotaDe('br', so as CargoSlug, outro);
      }
      // 1998 não tem Presidente: vai para Governador (no Brasil, São Paulo); 1989 só tem Presidente
      if (!temCargo(outro, cargoSlug)) {
        if (temCargo(outro, 'presidente')) return `${rotaDe(abr, 'presidente', outro)}${q ? `?${q}` : ''}`;
        // anos só com outro cargo (1978: Senador; 1982: Governador): o primeiro cargo do ano, na mesma abrangência
        const so = ELEICOES.find((e) => e.ano === outro)?.soCargos?.[0];
        if (so) {
          const destino = cargoPorSlug(so)!;
          // eleição municipal: a mesma cidade continua aberta (o DF não tem eleição municipal: vai para o Brasil)
          const a = abr === 'exterior' || !abrangenciaValida(abr, destino) ? 'br' : abr;
          const q2 = destino.municipal && cid && a === abr && cid !== cidadeUnica ? `?cid=${cid}${nivel !== 'municipios' ? `&nivel=${nivel}` : ''}` : '';
          return rotaDe(a, so as CargoSlug, outro) + q2;
        }
        return `${rotaDe(abr === 'br' || abr === 'exterior' ? 'sp' : abr, 'governador', outro)}${q ? `?${q}` : ''}`;
      }
      return `${rotaDe(abr, cargoSlug, outro)}${q ? `?${q}` : ''}`;
    },
    [abr, cargo, cargoSlug, turno, nivel, cid, cidadeUnica, porEstado, soUf],
  );

  // ---- dados
  // Na visão da cidade, cada nível tem seu arquivo por UF: zonas-cidade, bairros ou locais (ADRs 0009 e 0011)
  const nivelArquivo: NivelArquivo = porEstado ? 'estados' : cid ? (nivel === 'zonas' ? 'zonas-cidade' : nivel === 'locais' ? 'locais' : 'bairros') : regiaoLocais ? 'locais' : nivel === 'zonas' ? 'zonas-cidade' : 'municipios';
  const resultado = useResultado(ano, cargoSlug, turno, abr, nivelArquivo, cargo.municipal ? cid : null);
  // arquivo do mapa do estado: a ordem das cores sai dele, para cada candidato ter a mesma cor em todos os níveis
  // (eleição municipal: na cidade, os candidatos são só os dela; a ordem das cores sai do arquivo da cidade)
  const resultadoEstado = useResultado(ano, cargoSlug, turno, abr, cargo.municipal && cid ? nivelArquivo : 'municipios', cargo.municipal ? cid : null);
  const malhaUf = useMalha(ano, abr, 'municipios');
  const malhaZonas = useMalha(ano, !cid && nivel === 'zonas' && abr !== 'br' && abr !== 'exterior' ? abr : '', 'zonas');
  const malhaEstados = useMalhaEstados(ano, porEstado);
  // nome da UF na época (Território do Guaporé, Município Neutro…), da própria malha dos estados
  const nomeEstado = useCallback(
    (uf: string) => {
      const f = malhaEstados.dados?.municipios.features.find((x) => String(x.id) === uf);
      return (f?.properties as { n?: string } | null)?.n ?? nomeAbrangencia(uf);
    },
    [malhaEstados.dados],
  );
  const malhaCidade = useMalhaCidade(ano, cid ? abr : null, cid, cid ? (nivel as 'zonas' | 'bairros' | 'locais') : 'bairros');
  // mapa dos municípios de um estado: sem a linha externa (contorno do estado)
  const malhaEstado = useMemo(
    () => (malhaUf.dados && abr !== 'br' && abr !== 'exterior' && nivel === 'municipios'
      ? { ...malhaUf.dados, linhas: { type: 'FeatureCollection' as const, features: [] } }
      : malhaUf.dados),
    [malhaUf.dados, abr, nivel],
  );
  const regioes = useRegioes();
  // municípios da micro ou mesorregião escolhida (os da malha do ano)
  const cidadesRegiao = useMemo(() => {
    // por estado: as UFs das grandes regiões escolhidas
    if (porEstado) {
      const pais = regioesDoPais(reg);
      if (!pais || !malhaEstados.dados) return null;
      const ids = malhaEstados.dados.municipios.features.map((f) => String(f.id)).filter((u) => pais.some((r) => r.d === CODIGO_DA_UF[u]?.[0]));
      return ids.length ? ids.sort() : null;
    }
    // locais do estado inteiro: todas as cidades
    if (!reg && regiaoLocais && malhaUf.dados) return malhaUf.dados.municipios.features.map((f) => String((f.properties as { id?: string } | null)?.id ?? f.id)).sort();
    if (!reg || cid || !malhaUf.dados || abr === 'exterior') return null;
    // no Brasil só as grandes regiões; nos estados, as do IBGE (precisam do regioes.json)
    if (abr === 'br' ? !regioesDoPais(reg) : !regioes.dados) return null;
    const ids = malhaUf.dados.municipios.features.map((f) => String((f.properties as { id?: string } | null)?.id ?? f.id)).filter((i) => naRegiao(regioes.dados, i, reg));
    return ids.length ? ids.sort() : null;
  }, [reg, cid, regioes.dados, malhaUf.dados, abr, nivel, porEstado, malhaEstados.dados, regiaoLocais]);
  const malhaRegiao = useMalhaRegiao(ano, regiaoLocais ? abr : null, reg || 'estado', regiaoLocais ? cidadesRegiao : null);
  // a visão por locais (cidade ou região) usa a mesma malha montada: áreas, círculos e fundo
  const malhaLocais = cid ? malhaCidade : regiaoLocais ? malhaRegiao : null;
  const malha = porEstado ? { dados: malhaEstados.dados, carregando: malhaEstados.carregando }
    : malhaLocais
      ? { dados: malhaLocais.dados?.malha ?? null, carregando: malhaLocais.carregando || (regiaoLocais && !cidadesRegiao) }
      : !cid && nivel === 'zonas' && abr !== 'br' && abr !== 'exterior' ? { dados: malhaZonas.dados, carregando: malhaZonas.carregando }
      : { dados: malhaEstado, carregando: malhaUf.carregando };
  const bairros = useBairros(ano, cid || regiaoLocais ? abr : null);
  const locais = useLocais(ano, nivel === 'zonas' || cid || regiaoLocais ? abr : null);
  const municipios = useMunicipios(ano);

  const indiceMunicipios = useMemo(() => {
    const porIbge = new Map<string, { nome: string; uf: string }>();
    const porPais = new Map<string, { nome: string; cidades: string[] }>();
    for (const m of municipios.dados ?? []) {
      if (m.uf === 'zz') {
        const p = porPais.get(m.paisNum!) ?? { nome: m.nomePais!, cidades: [] };
        p.cidades.push(m.tse);
        porPais.set(m.paisNum!, p);
      } else porIbge.set(m.ibge, { nome: m.nome, uf: m.uf });
    }
    return { porIbge, porPais };
  }, [municipios.dados]);
  // no mapa do exterior a área é o país: cidade escolhida → país dela
  const paisDe = (id: string) => (indiceMunicipios.porPais.has(id) ? id : municipios.dados?.find((x) => x.uf === 'zz' && x.tse === id)?.paisNum ?? id);
  // cidade do exterior pelo código: "Lisboa (Portugal)"
  const nomeExterior = (id: string) => {
    const m = municipios.dados?.find((x) => x.uf === 'zz' && x.tse === id);
    return m ? `${titulo(m.nome)} (${m.nomePais})` : 'Exterior';
  };
  // no DF a "cidade" é a UF inteira: mostra "Distrito Federal", não "Brasília"
  const nomeCidade = (ibge: string) => (ibge === cidadeUnica ? nomeAbrangencia(abr) : titulo(indiceMunicipios.porIbge.get(ibge)?.nome ?? 'Cidade'));

  // exterior: continentes escolhidos → cidades (para somar) e países (para destacar no mapa)
  const contsExt = abr === 'exterior' ? continentesDe(reg) : null;
  const exteriorRegiao = useMemo(() => {
    if (!contsExt || !municipios.dados) return null;
    const ss = new Set(contsExt.map((c) => c.s));
    const cidades = new Set<string>(), paises = new Set<string>();
    for (const m of municipios.dados) {
      if (m.uf !== 'zz') continue;
      const c = continenteDe(m);
      if (c && ss.has(c)) { cidades.add(m.tse); paises.add(m.paisNum!); }
    }
    return { cidades, paises };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reg, abr, municipios.dados]);
  // região escolhida no mapa dos municípios: destaca e soma só ela
  const municipiosRegiao = useMemo(() => {
    if (!cidadesRegiao || !reg) return null;
    if (nivel === 'municipios') return new Set(cidadesRegiao);
    // zonas do estado com região: as zonas das cidades dela
    if (nivel === 'zonas' && !cid && malhaZonas.dados) {
      const cs = new Set(cidadesRegiao);
      return new Set(malhaZonas.dados.municipios.features.filter((f) => cs.has(String(f.properties?.ibge))).map((f) => String(f.id)));
    }
    return null;
  }, [nivel, cidadesRegiao, reg, cid, malhaZonas.dados]);
  // zonas por cidade: quantas a cidade tem (uma só = o município inteiro, com o nome dele)
  const zonasPorCidade = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of malhaZonas.dados?.municipios.features ?? []) { const i = String(f.properties?.ibge); m.set(i, (m.get(i) ?? 0) + 1); }
    return m;
  }, [malhaZonas.dados]);
  // locais de votação da região (visão da região por locais)
  const locaisRegiao = useMemo(
    () => (regiaoLocais && cidadesRegiao && locais.dados ? cidadesRegiao.flatMap((c) => locais.dados!.porCidade.get(c) ?? []) : null),
    [regiaoLocais, cidadesRegiao, locais.dados],
  );
  const regPais = abr === 'br' ? regioesDoPais(reg) : null;
  const nomeRegiao = regPais ? nomeRegioesPais(regPais) : contsExt ? nomeLista(contsExt) : reg ? regioes.dados?.regioes[reg]?.nome ?? null : null;
  const tipoRegiao = regPais ? (regPais.length > 1 ? 'Regiões do país' : 'Região do país')
    : contsExt ? (contsExt.length > 1 ? 'Continentes e regiões do mundo' : 'Continente ou região do mundo')
    : reg && regioes.dados?.regioes[reg] ? NOME_TIPO_REGIAO[regioes.dados.regioes[reg].tipo] : '';

  // unidades (zona/bairro/local) da cidade aberta
  const unidadesDaCidade = useMemo(() => {
    if (!cid) return null;
    if (nivel === 'bairros') return new Set((bairros.dados?.porCidade.get(cid) ?? []).map((b) => b.id));
    if (nivel === 'locais') return new Set((locais.dados?.porCidade.get(cid) ?? []).map((l) => l.id));
    // zonas: todas as zonas da cidade no arquivo de resultados, mesmo as sem desenho (zona extinta depois, sem
    // local com ponto conhecido) — o total da cidade fica igual nas visões Zonas e Locais
    const ids = new Set((malhaCidade.dados?.malha.municipios.features ?? []).map((f) => String(f.id)));
    const arq = resultado.dados;
    // (só ids de zona, "{ibge}-{zona}": no arquivo de uma cidade da eleição municipal também há "{ibge}-t-nome" de bairro)
    const ehZona = new RegExp(`^${cid}-\\d+$`);
    if (arq && !arq.resumo) for (const k of Object.keys(arq.mun)) if (ehZona.test(k)) ids.add(k);
    return ids;
  }, [cid, nivel, bairros.dados, locais.dados, malhaCidade.dados, resultado.dados]);

  const recorteMunicipios = useMemo(() => {
    // soma das unidades selecionadas (no exterior, um país vale as cidades dele; uma cidade, ela mesma)
    if (multi) return abr === 'exterior' ? new Set(selecao.flatMap((id) => indiceMunicipios.porPais.get(id)?.cidades ?? [id])) : new Set(selecao);
    if (mun) {
      if (abr === 'exterior') return new Set(indiceMunicipios.porPais.get(mun)?.cidades ?? [mun]);
      return new Set([mun]);
    }
    if (cid) return unidadesDaCidade ?? new Set<string>();
    if (exteriorRegiao) return exteriorRegiao.cidades;
    if (regiaoLocais) return new Set((locaisRegiao ?? []).map((l) => l.id));
    return municipiosRegiao;
  }, [mun, multi, selecao, abr, cid, unidadesDaCidade, municipiosRegiao, indiceMunicipios, regiaoLocais, locaisRegiao, exteriorRegiao]);

  // áreas do Atlas que reúnem vários locais (properties.inclui): área → locais incluídos
  const gruposAreas = useMemo(() => {
    const g = new Map<string, string[]>();
    if (nivel !== 'locais' || !malhaLocais) return g;
    for (const f of malhaLocais.dados?.malha.municipios.features ?? []) {
      const inc = (f.properties as { inclui?: string[] } | null)?.inclui;
      if (inc?.length) g.set(String(f.id), inc);
    }
    return g;
  }, [nivel, malhaLocais]);
  // local escolhido na busca que o Atlas juntou a outra área: seleciona a área que o contém
  useEffect(() => {
    if (nivel !== 'locais' || !mun || !gruposAreas.size || gruposAreas.has(mun)) return;
    for (const [area, inc] of gruposAreas) if (inc.includes(mun)) return atualizarBusca({ mun: area });
  }, [nivel, mun, gruposAreas, atualizarBusca]);

  const visao = useMemo(() => {
    if (!resultado.dados) return null;
    // o foco aponta para índices do arquivo atual; ignora se não couber
    const arq = !resultado.dados.resumo && gruposAreas.size ? agruparLocais(resultado.dados, gruposAreas) : resultado.dados;
    const focoValido = foco && !arq.resumo && (foco.tipo === 'c' ? foco.idx < arq.cands.length : foco.idx < arq.partidos.length) ? foco : null;
    const base = resultadoEstado.dados;
    const totalCores = base && !base.resumo ? { c: base.total.c, p: base.total.p, pintam: base.pintam } : undefined;
    definirAnoCores(ano);
    definirCoresEscolhidas(coresEscolhidas);
    const v = calcularVisao(arq, { abr, municipios: recorteMunicipios, ano }, { daltonico, foco: focoValido, focoSoVitorias, municipios: municipios.dados ?? undefined, totalCores });
    // por estado, com grandes regiões escolhidas: a lista de eleitos só das UFs delas
    if (porEstado && v.eleitosPorUf && recorteMunicipios) v.eleitosPorUf = Object.fromEntries(Object.entries(v.eleitosPorUf).filter(([uf]) => recorteMunicipios.has(uf)));
    return v;
  }, [resultado.dados, resultadoEstado.dados, gruposAreas, abr, recorteMunicipios, daltonico, foco, focoSoVitorias, municipios.dados, ano, coresEscolhidas, porEstado]);

  // ---- nomes
  const nomeUnidade = (id: string): string => {
    if (nivel === 'zonas') {
      const [ib, z] = id.split('-');
      if (cid) return `Zona ${z}`;
      const cidade = titulo(indiceMunicipios.porIbge.get(ib)?.nome ?? ib);
      return (zonasPorCidade.get(ib) ?? 1) > 1 ? `${cidade} · Zona ${z}` : cidade;
    }
    if (nivel === 'bairros') {
      const b = bairros.dados?.porId.get(id);
      return b ? (b.origem === 't' ? titulo(b.nome) : b.nome) : 'Bairro';
    }
    const l = locais.dados?.porId.get(id);
    return l ? titulo(l.nome) : 'Local de votação';
  };

  // eleições antigas: município que votou junto com outro (mesma zona eleitoral) tem o próprio polígono com "z" = de quem
  // é o resultado; no mapa ele tem a mesma cor e é selecionado junto (o resultado conta uma vez só)
  const juntosArquivo = (resultado.dados as { juntos?: Record<string, string> } | null)?.juntos;
  const juntoDe = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of malha.dados?.municipios.features ?? []) if (f.properties?.z) m.set(String(f.id), String(f.properties.z));
    // e os do cargo (scripts/juntos.py): votou junto neste cargo, mas tem resultado próprio em outro do ano
    if (!porEstado) for (const [i, z] of Object.entries(juntosArquivo ?? {})) if (!m.has(i)) m.set(i, z);
    return m;
  }, [malha.dados, juntosArquivo, porEstado]);
  const juntosCom = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const [i, z] of juntoDe) m.set(z, [...(m.get(z) ?? []), i]);
    return m;
  }, [juntoDe]);
  const comJuntos = (ids: string[]) => (juntosCom.size ? ids.flatMap((i) => [i, ...(juntosCom.get(i) ?? [])]) : ids);
  // mapa do Brasil, Governador: estado sem eleição no ano/turno (planilha "Mapas de Governador" do acervo) fica em preto
  const semEleicao = useMemo(() => {
    if (abr !== 'br' || cargoSlug !== 'governador') return null;
    const l = SEM_ELEICAO_GOVERNADOR[`${ano}-${turno}`];
    return l?.length ? new Set(l) : null;
  }, [abr, cargoSlug, ano, turno]);
  const coresMapa = useMemo(() => {
    const c = visao?.cores ?? null;
    if (!c || (!juntoDe.size && !semEleicao)) return c;
    const n = new Map(c);
    for (const [i, z] of juntoDe) { const cor = c.get(z); if (cor) n.set(i, cor); }
    if (semEleicao) {
      // UF da época: o MS era do MT (até 1979), o TO de Goiás (até 1988) e a cidade do Rio, o Distrito Federal (até 1960)
      const daEpoca = (id: string, uf: string) =>
        id === '3304557' && ano < 1960 ? 'df' : uf === 'ms' && ano < 1979 ? 'mt' : uf === 'to' && ano < 1989 ? 'go' : uf;
      for (const f of malha.dados?.municipios.features ?? []) {
        const id = String(f.id);
        if (n.has(id) || juntoDe.has(id)) continue;
        const uf = porEstado ? id : daEpoca(id, String(f.properties?.uf ?? ''));
        if (semEleicao.has(uf)) n.set(id, SEM_ELEICAO);
      }
    }
    return n;
  }, [visao?.cores, juntoDe, semEleicao, malha.dados, porEstado, ano]);
  // ---- contador de vitórias (ADR 0024): em quantas unidades do mapa cada concorrente venceu, contando como o mapa pinta
  // (quem votou junto conta com o resultado da sede). A capital (do estado; no Brasil, a do país) vem à parte. Unidade sem
  // resultado deixa o mapa parcial: o painel avisa que a contagem pode mudar.
  const vitorias = useMemo(() => {
    const venc = visao?.vencedores;
    if (!venc || !malha.dados || (mun && !multi) || abr === 'exterior' || resultado.dados?.resumo) return null;
    const ids = new Set<string>();
    for (const f of malha.dados.municipios.features) {
      if (f.geometry?.type !== 'Polygon' && f.geometry?.type !== 'MultiPolygon') continue;
      ids.add(String((f.properties as { id?: string } | null)?.id ?? f.id));
    }
    // locais de votação sem área (círculos) também são unidades
    if (nivel === 'locais' || nivel === 'bairros') for (const k of venc.keys()) ids.add(k);
    if (!ids.size) return null;
    const capital = nivel !== 'municipios' || cid || porEstado ? null
      : abr === 'br' ? capitalDoPais(ano) : (() => { const c = capitalDoEstado(abr, ano); return c ? { ibge: c, nome: 'Capital' } : null; })();
    const porLinha = new Map<string, { n: number; capital: boolean }>();
    let semDado = 0, total = 0;
    for (const id of ids) {
      if (recorteMunicipios && !recorteMunicipios.has(id)) continue;
      if (coresMapa?.get(id) === SEM_ELEICAO) continue; // sem eleição no estado: não falta nada
      // não são municípios (as lagoas dos Patos e Mirim, o território de Fernando de Noronha, sem voto próprio) ou ainda não
      // existiam (Boa Esperança do Norte, MT, primeira eleição em 2024)
      if (id === '4300001' || id === '4300002' || id === 'fn' || (id === '5101837' && ano < 2024)) continue;
      total++;
      const w = venc.get(juntoDe.get(id) ?? id);
      if (!w) { semDado++; continue; }
      if (w === 'empate') continue;
      const acc = porLinha.get(w) ?? { n: 0, capital: false };
      if (capital && id === capital.ibge) acc.capital = true; else acc.n++;
      porLinha.set(w, acc);
    }
    if (!porLinha.size) return null;
    const unidade = porEstado ? ['estado', 'estados'] : nivel === 'zonas' ? ['zona', 'zonas'] : nivel === 'bairros' ? (malha.dados.municipios.features.some((f) => (f.properties as { t?: string } | null)?.t) ? ['distrito', 'distritos'] : ['bairro', 'bairros'])
      : nivel === 'locais' ? ['local de votação', 'locais de votação'] : ['município', 'municípios'];
    return { porLinha, unidade: unidade as [string, string], capital: capital?.nome ?? null, semDado, total };
  }, [visao?.vencedores, malha.dados, mun, multi, abr, resultado.dados, nivel, cid, porEstado, ano, recorteMunicipios, coresMapa, juntoDe]);
  // ---- exportar os resultados da tela numa planilha (CSV, ADR 0026): as unidades do recorte (cidade aberta, região,
  // seleção somada) ou todas as do arquivo; uma linha por unidade e concorrente
  const exportar = useCallback(() => {
    const arq = resultado.dados;
    if (!arq || arq.resumo) return;
    const base = multi ? new Set(selecao) : cid ? unidadesDaCidade : regiaoLocais ? new Set((locaisRegiao ?? []).map((l) => l.id)) : reg ? recorteMunicipios : null;
    const ids = Object.keys(arq.mun).filter((k) => !base || base.has(k)).sort();
    const unidades = ids.map((id) => {
      if (porEstado) return { id, nome: nomeEstado(id), uf: id };
      if (nivel === 'municipios') {
        const m = indiceMunicipios.porIbge.get(id);
        return { id, nome: m ? titulo(m.nome) : nomeMunicipio(id), uf: m?.uf ?? abr };
      }
      return { id, nome: nomeUnidade(id), uf: abr };
    });
    const tipoUnidade = porEstado ? 'Estado' : { municipios: 'Município', zonas: 'Zona', bairros: 'Bairro', locais: 'Local de votação' }[nivel];
    const csv = montarCsv(arq, { ano, cargo: cargo.nome, turno, tipoUnidade, unidades });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sigoli-${ano}-${cargoSlug}${turno === 2 ? '-2turno' : ''}-${cid ?? abr}${porEstado ? '-estados' : ''}${nivel !== 'municipios' ? `-${nivel}` : ''}${reg ? `-${reg.replace(/,/g, '-')}` : ''}-resultados.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultado.dados, multi, selecao, cid, unidadesDaCidade, regiaoLocais, locaisRegiao, reg, recorteMunicipios, porEstado, nivel, indiceMunicipios, abr, ano, cargo, turno, cargoSlug, zonasPorCidade]);
  const nomeMunicipio = (id: string) => {
    const m = indiceMunicipios.porIbge.get(id);
    const f = m ? null : malha.dados?.municipios.features.find((x) => String(x.id) === id);
    return m ? titulo(m.nome) : f?.properties?.n ? titulo(String(f.properties.n)) : id;
  };

  const nomeRecorte = useMemo(() => {
    if (multi) {
      const rotulo = abr === 'exterior' ? 'lugares do exterior' : cid || regiaoLocais ? { zonas: 'zonas', bairros: 'bairros', locais: 'locais de votação' }[nivel as 'zonas' | 'bairros' | 'locais'] : nivel === 'zonas' ? 'zonas' : 'municípios';
      return `${selecao.length} ${rotulo} somados`;
    }
    if (cid) return mun ? nomeUnidade(mun) : nomeCidade(cid);
    if (regiaoLocais) return mun ? nomeUnidade(mun) : nomeRegiao ?? nomeAbrangencia(abr);
    if (mun && nivel === 'zonas') return nomeUnidade(mun);
    if (mun) {
      if (porEstado) return nomeEstado(mun);
      if (abr === 'exterior') return indiceMunicipios.porPais.get(mun)?.nome ?? nomeExterior(mun);
      const m = indiceMunicipios.porIbge.get(mun);
      const juntos = juntosCom.get(mun);
      if (juntos?.length) return `${m ? titulo(m.nome) : 'Município'} (com ${juntos.map(nomeMunicipio).join(', ')})`;
      return m ? titulo(m.nome) : 'Município';
    }
    if (nomeRegiao) return nomeRegiao;
    return nomeAbrangencia(abr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mun, multi, selecao, abr, cid, nivel, regiaoLocais, nomeRegiao, indiceMunicipios, bairros.dados, locais.dados, juntosCom, porEstado, nomeEstado, zonasPorCidade]);

  // linha de contexto abaixo do título
  const contexto = useMemo(() => {
    if (multi) {
      const nomes = selecao.map((id) => (abr === 'exterior' ? indiceMunicipios.porPais.get(id)?.nome ?? nomeExterior(id) : cid || regiaoLocais || nivel === 'zonas' ? nomeUnidade(id) : titulo(indiceMunicipios.porIbge.get(id)?.nome ?? id)));
      return `${nomes.slice(0, 6).join(' + ')}${nomes.length > 6 ? ` e mais ${nomes.length - 6}` : ''} · ${modoSoma ? 'toque para tirar ou pôr' : 'shift + clique para tirar ou pôr'}`;
    }
    if (exteriorRegiao && !mun) {
      const n = exteriorRegiao.paises.size;
      return `${tipoRegiao} · ${n} ${n === 1 ? 'país' : 'países'}`;
    }
    // região sem nada escolhido: tipo, municípios e locais
    if (reg && !cid && !mun && nomeRegiao && cidadesRegiao) {
      const unidade = porEstado ? ['estado', 'estados'] : ['município', 'municípios'];
      const partes = [abr === 'br' ? tipoRegiao : `${tipoRegiao} · ${abr.toUpperCase()}`, `${cidadesRegiao.length} ${cidadesRegiao.length === 1 ? unidade[0] : unidade[1]}`];
      if (regiaoLocais && locaisRegiao) partes.push(`${locaisRegiao.length} locais de votação`);
      return partes.join(' · ');
    }
    if (!cid && !regiaoLocais) {
      if (nivel !== 'zonas' || !mun) return null;
      // zona do estado: a cidade, a zona, locais e eleitores
      const [ib, z] = mun.split('-');
      const ls = (locais.dados?.porCidade.get(ib) ?? []).filter((l) => l.zona === z);
      return [(zonasPorCidade.get(ib) ?? 1) > 1 ? `Zona ${z}` : `Zona ${z} (a cidade inteira)`, `${ls.length} locais de votação`, `${votos(ls.reduce((s, l) => s + l.eleitorado, 0))} eleitores`].join(' · ');
    }
    if (!cid) {
      // um local da região
      const l = mun ? locais.dados?.porId.get(mun) : null;
      if (!l) return null;
      const b = bairros.dados?.porId.get(l.idBairro);
      return [b ? (b.origem === 't' ? titulo(b.nome) : b.nome) : l.bairro && titulo(l.bairro), nomeCidade(l.ibge), `Zona ${l.zona}`, `${votos(l.eleitorado)} eleitores`]
        .filter(Boolean).join(' · ');
    }
    const qtd = unidadesDaCidade?.size ?? 0;
    const rotulo = { zonas: ['zona eleitoral', 'zonas eleitorais'], bairros: ['bairro', 'bairros'], locais: ['local de votação', 'locais de votação'] }[nivel as 'zonas' | 'bairros' | 'locais'];
    if (!mun) return `${nomeAbrangencia(abr)} · ${qtd} ${qtd === 1 ? rotulo[0] : rotulo[1]}`;
    if (nivel === 'zonas') {
      const ls = (locais.dados?.porCidade.get(cid) ?? []).filter((l) => l.zona === mun.split('-')[1]);
      const eleitores = ls.reduce((s, l) => s + l.eleitorado, 0);
      return `${nomeCidade(cid)} · ${ls.length} locais de votação · ${votos(eleitores)} eleitores`;
    }
    if (nivel === 'bairros') {
      const b = bairros.dados?.porId.get(mun);
      if (!b) return null;
      return [nomeCidade(b.ibge), `${b.locais} ${b.locais === 1 ? 'local' : 'locais'} de votação`, `${votos(b.eleitorado)} eleitores`,
        b.origem === 'i' ? 'área do IBGE' : 'bairro informado pelo TSE'].join(' · ');
    }
    const l = locais.dados?.porId.get(mun);
    if (!l) return null;
    const b = bairros.dados?.porId.get(l.idBairro);
    return [b ? (b.origem === 't' ? titulo(b.nome) : b.nome) : l.bairro && titulo(l.bairro), nomeCidade(l.ibge), `Zona ${l.zona}`, `${votos(l.eleitorado)} eleitores`]
      .filter(Boolean).join(' · ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mun, multi, selecao, nivel, cid, abr, reg, regiaoLocais, nomeRegiao, tipoRegiao, cidadesRegiao, locaisRegiao, unidadesDaCidade, bairros.dados, locais.dados, indiceMunicipios, modoSoma, porEstado, zonasPorCidade]);

  // locais de votação da zona, do bairro ou da área do Atlas selecionada (lista no painel)
  const locaisDaUnidade = useMemo(() => {
    if ((!cid && !regiaoLocais) || !selecao.length) return null;
    if (nivel === 'locais') {
      const ids = selecao.flatMap((id) => [id, ...(gruposAreas.get(id) ?? [])]);
      if (ids.length < 2) return null;
      return ids.map((id) => locais.dados?.porId.get(id)).filter((l): l is Local => !!l).sort((a, b) => b.eleitorado - a.eleitorado);
    }
    const ls = locais.dados?.porCidade.get(cid!) ?? [];
    const sel = new Set(nivel === 'zonas' ? selecao.map((id) => id.split('-')[1]) : selecao);
    const filtro = nivel === 'zonas' ? (l: Local) => sel.has(l.zona) : (l: Local) => sel.has(l.idBairro);
    return ls.filter(filtro).sort((a, b) => b.eleitorado - a.eleitorado);
  }, [cid, regiaoLocais, selecao, nivel, locais.dados, gruposAreas]);

  const trilha = useMemo(() => {
    const itens: { rotulo: string; acao: () => void; href?: string }[] = [];
    if (abr !== 'br') itens.push({ rotulo: 'Brasil', acao: () => irPara('br'), href: `${rotaDe('br', cargoSlug, ano)}${turno === 2 ? '?t=2' : ''}` });
    if ((selecao.length || reg || cid) && abr !== 'br') itens.push({ rotulo: nomeAbrangencia(abr), acao: () => atualizarBusca({ mun: null, reg: null, cid: null, nivel: null, foco: null }) });
    if (cid && selecao.length && cid !== cidadeUnica) itens.push({ rotulo: nomeCidade(cid), acao: () => atualizarBusca({ mun: null, foco: null }) });
    if (!cid && nomeRegiao && selecao.length) itens.push({ rotulo: nomeRegiao, acao: () => atualizarBusca({ mun: null, foco: null }) });
    return itens;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abr, selecao, reg, cid, nomeRegiao, irPara, atualizarBusca, cargoSlug, turno, indiceMunicipios]);

  // ---- interações do mapa
  const abrirCidade = useCallback(
    (ibge: string) => atualizarBusca({ cid: ibge, nivel: null, mun: null, reg: null, foco: null }),
    [atualizarBusca],
  );

  const aoSelecionar = useCallback(
    (idClicado: string | null, somar = false) => {
      if (!idClicado) return atualizarBusca({ mun: null });
      if (porEstado) {
        // cargo estadual: o estado abre com os municípios dele; cargo nacional: o resultado do estado aparece aqui
        if (resultado.dados?.resumo) return irPara(idClicado);
        return atualizarBusca({ mun: idClicado === mun ? null : idClicado });
      }
      // município que votou junto com outro: seleciona o resultado da zona
      const id = juntoDe.get(idClicado) ?? idClicado;
      // shift + clique (ou o modo "somar vários"): põe ou tira a unidade da soma (não vale na visão Brasil)
      if ((somar || modoSoma) && abr !== 'br') {
        const nova = selecao.includes(id) ? selecao.filter((x) => x !== id) : [...selecao, id];
        return atualizarBusca({ mun: nova.length ? nova.join(',') : null, foco: null });
      }
      if (abr === 'br') {
        // na visão Brasil, clicar num município abre o estado já com ele selecionado
        const uf = ufDoIbge(id, ano);
        if (uf) return irPara(uf, cargoSlug, { mun: id });
      }
      atualizarBusca({ mun: id === mun ? null : id });
    },
    [abr, ano, mun, selecao, cargoSlug, irPara, atualizarBusca, modoSoma, juntoDe, porEstado, resultado.dados],
  );

  // duplo clique num município (estado, sem zonas) abre a visão da cidade
  const aoAbrir = useCallback(
    (id: string) => {
      if (cid || abr === 'br' || abr === 'exterior' || nivel !== 'municipios' || !comZonas) return;
      abrirCidade(id);
    },
    [cid, abr, nivel, abrirCidade, comZonas],
  );

  const descreverFeicao = useCallback(
    (id: string): { titulo: string; linha: string } | null => {
      const arq = resultado.dados;
      if (!arq) return null;
      if (porEstado) {
        const nome = nomeEstado(id);
        if (arq.resumo) {
          const r = arq.mun[id];
          if (!r) return { titulo: nome, linha: 'Sem dados' };
          const quem = r[2] ? `${titulo(r[2])} (${arq.partidos[r[0]]})` : arq.partidos[r[0]];
          return { titulo: nome, linha: `${quem} · ${pct(r[1] / 1000)} · clique para abrir o estado` };
        }
        const r = arq.mun[id];
        return { titulo: nome, linha: r ? linhaVencedor(arq, [r]) : 'Sem dados' };
      }
      if (nivelArquivo !== 'municipios' && !arq.resumo) {
        let tituloDica = nomeUnidade(id);
        // na região por locais, o nome da cidade ajuda
        if (regiaoLocais) { const l = locais.dados?.porId.get(id); if (l) tituloDica += ` · ${nomeCidade(l.ibge)}`; }
        const r = arq.mun[id];
        return { titulo: tituloDica, linha: r ? linhaVencedor(arq, [r]) : 'Sem votos neste cargo' };
      }
      const nome = abr === 'exterior'
        ? indiceMunicipios.porPais.get(id)?.nome
        : indiceMunicipios.porIbge.get(id) ? `${titulo(indiceMunicipios.porIbge.get(id)!.nome)} (${indiceMunicipios.porIbge.get(id)!.uf.toUpperCase()})`
        : juntoDe.has(id) ? nomeMunicipio(id) : undefined;
      if (!nome) return null;
      if (arq.resumo) {
        const r = arq.mun[id];
        if (!r) return { titulo: nome, linha: 'Sem dados' };
        const quem = r[2] ? `${titulo(r[2])} (${arq.partidos[r[0]]})` : arq.partidos[r[0]];
        return { titulo: nome, linha: `${quem} · ${pct(r[1] / 1000)}` };
      }
      const sede = juntoDe.get(id);
      if (sede && arq.mun[sede]) return { titulo: nome, linha: `Votos junto com ${nomeMunicipio(sede)}: ${linhaVencedor(arq, [arq.mun[sede]])}` };
      const regs = abr === 'exterior' ? (indiceMunicipios.porPais.get(id)?.cidades ?? []).map((c) => arq.mun[c]).filter(Boolean) : [arq.mun[id]].filter(Boolean);
      if (!regs.length) return { titulo: nome, linha: 'Sem votos neste cargo' };
      const dica = abr !== 'br' && abr !== 'exterior' ? ' · dois cliques: zonas, bairros e locais' : '';
      return { titulo: nome, linha: linhaVencedor(arq, regs) + dica };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [resultado.dados, abr, indiceMunicipios, nivelArquivo, bairros.dados, locais.dados, regiaoLocais, juntoDe, porEstado, nomeEstado, zonasPorCidade],
  );

  const mudarNivel = useCallback(
    // a região escolhida continua ao trocar entre Municípios e Locais
    (n: Nivel) => atualizarBusca({ nivel: n === 'municipios' ? null : n, mun: null, reg: !cid ? reg : null, foco: null }),
    [atualizarBusca, cid, reg],
  );

  const carregando = resultado.carregando || malha.carregando || bairros.carregando || locais.carregando;
  // cidade sem bairros do IBGE: os "bairros" são os distritos/subdistritos do IBGE (ADR 0028)
  const comDistritos = !!cid && nivel === 'bairros' && !!malhaCidade.dados?.malha.municipios.features.some((f) => (f.properties as { t?: string } | null)?.t);
  const ausente = resultado.erro instanceof ArquivoAusente;
  const chaveMapa = porEstado ? 'br:estados' : cid ? `${abr}:${cid}:${nivel}` : regiaoLocais ? `${abr}:regiao:${reg ?? 'estado'}` : nivel === 'zonas' ? `${abr}:zonas` : abr;
  // município selecionado no estado: oferece abrir a cidade (no toque não há duplo clique óbvio)
  const cidadeSelecionada = !cid && nivel === 'municipios' && mun && abr !== 'br' && abr !== 'exterior' ? mun : null;

  return (
    <div className="app">
      <Filtros
        ano={ano}
        hrefAno={hrefAno}
        abr={abr}
        cargo={cargo}
        regiaoSelecionada={reg}
        regioesPais={(abr === 'br' && !cid && nivel === 'municipios' && !!resultado.dados && (porEstado || !resultado.dados.resumo)) || (abr === 'exterior' && !!resultado.dados)}
        detalheEstado={abr === 'br' && !cargo.municipal ? { ativo: porEstado, fixo: soUf, aoMudar: (v) => atualizarBusca({ det: v ? 'uf' : null, mun: null, foco: null }) } : null}
        malha={malhaUf.dados}
        regioes={regioes.dados}
        municipios={municipios.dados}
        legenda={visao?.legenda ?? []}
        escalaFoco={foco && visao ? [...visao.candidatos, ...visao.partidos].find((l) => l.chave === `${foco.tipo}:${foco.idx}`) ?? null : null}
        modoCalor={!!foco}
        tema={tema}
        daltonico={daltonico}
        aoMudarAbrangencia={(a) => irPara(a)}
        aoMudarRegiao={(r) => atualizarBusca({ reg: r, mun: null, foco: null })}
        aoEscolherMunicipio={(m) => {
          if (modoSoma && m.uf === abr && !cid) return aoSelecionar(m.ibge);
          if (m.uf !== abr) return irPara(m.uf, cargoSlug, cid ? { cid: m.ibge, nivel } : { mun: m.ibge });
          if (cid) return atualizarBusca({ cid: m.ibge, mun: null, reg: null });
          atualizarBusca({ mun: m.ibge, reg: null, nivel: null });
        }}
        nivel={nivel}
        cidade={cid ? nomeCidade(cid) : null}
        aoMudarNivel={mudarNivel}
        locaisDaCidade={cid ? locais.dados?.porCidade.get(cid) ?? null : locaisRegiao}
        aoEscolherLocal={(id) => (modoSoma && nivel === 'locais' ? aoSelecionar(id) : atualizarBusca({ nivel: 'locais', mun: id, foco: null }))}
        aoEscolherExterior={(id) => aoSelecionar(id)}
        modoSoma={modoSoma}
        aoAlternarSoma={abr !== 'br' ? () => setModoSoma((x) => !x) : undefined}
        aoFecharCidade={cidadeUnica ? undefined : () => atualizarBusca({ cid: null, nivel: null, mun: cid, foco: null })}
        aoAlternarTema={alternarTema}
        aoAlternarDaltonico={alternarDaltonico}
      />
      <main className="mapa" aria-label={`Mapa de ${cargo.nome} — ${cid ? nomeCidade(cid) : nomeAbrangencia(abr)}`}>
        {malha.dados ? (
          <Mapa
            chave={chaveMapa}
            malha={malha.dados}
            // no nível Locais as áreas do Atlas cobrem a cidade inteira: sem o contorno do município por baixo
            fundo={regiaoLocais ? malhaRegiao.dados?.fundo ?? null : cid && !(nivel === 'locais' && !malhaCidade.dados?.pontos.features.length) ? malhaCidade.dados?.fundo ?? null : null}
            pontos={malhaLocais ? malhaLocais.dados?.pontos ?? null : null}
            cores={coresMapa}
            selecionado={abr === 'exterior' && mun ? paisDe(mun) : mun}
            selecionados={multi ? (abr === 'exterior' ? [...new Set(selecao.map(paisDe))] : comJuntos(selecao)) : mun && juntosCom.has(mun) ? comJuntos([mun]) : undefined}
            semContornoFundo={nivel === 'bairros'}
            destaque={exteriorRegiao?.paises ?? municipiosRegiao}
            mundo={abr === 'exterior'}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            nomeArquivo={`sigoli-${ano}-${cargoSlug}${turno === 2 ? '-2turno' : ''}-${cid ?? abr}${porEstado ? '-estados' : ''}${nivel !== 'municipios' ? `-${nivel}` : ''}${reg ? `-${reg.replace(/,/g, '-')}` : ''}`}
            descrever={descreverFeicao}
            aoExportar={resultado.dados && !resultado.dados.resumo ? exportar : undefined}
            tracoArea={regiaoLocais ? 0.1 : undefined}
          />
        ) : null}
        {carregando ? <Carregando texto={`Carregando ${cargo.nome.toLowerCase()}, ${cid ? nomeCidade(cid) : nomeAbrangencia(abr)}…`} /> : null}
        <p className="creditos-mapa">
          Malha: {porEstado && ano < 2002 ? 'limites estaduais da época (acervo Sigoli.TSE)' : ano < 1950 && ano !== 1945 ? `municipal de ${ano < 1872 ? 1872 : 1940} (acervo Sigoli.TSE, municípios da época)` : 'IBGE'}{porEstado && ano < 2002 ? '' : ano < 1950 && ano !== 1945 ? '' : cid && nivel === 'bairros' ? (comDistritos ? ' (distritos e subdistritos: Censo 2022)' : ' (bairros: Censo 2022)') : ano <= 1986 && ano >= 1945 ? ' (histórica, municípios da época)' : ' 2025'} · Resultados: {(resultado.dados && !resultado.dados.resumo && resultado.dados.fonte) || fonteDoAno(ano) || 'TSE'}
          {porEstado ? ' · Mapa por estado (resultado de cada estado inteiro)' : ''}
          {nivel === 'zonas' ? ' · Áreas das zonas aproximadas pelos locais de votação' : ''}
          {cid && nivel === 'bairros' && !comDistritos ? ' · Círculos: bairros do cadastro do TSE, sem área no IBGE' : ''}
          {(cid || regiaoLocais) && nivel === 'locais'
            ? [
              malhaLocais?.dados?.malha.municipios.features.length ? `Áreas dos locais: Atlas Eleitoral 2026 (@mroctoz)${ano !== 2026 ? `, casadas com os locais de ${ano}` : ''}` : '',
              malhaLocais?.dados?.pontos.features.length ? 'Círculos: locais de votação, pelo tamanho do eleitorado' : '',
            ].filter(Boolean).map((t) => ` · ${t}`).join('')
            : ''}
        </p>
      </main>
      <Painel
        ano={ano}
        cargo={cargo}
        abr={abr}
        turno={turno}
        nomeRecorte={nomeRecorte}
        contexto={contexto}
        nota={mun && !multi && resultado.dados && !resultado.dados.resumo ? (resultado.dados as { notas?: Record<string, string> }).notas?.[mun] ?? null : null}
        nivel={nivelArquivo === 'municipios' ? 'municipios' : nivel}
        locais={locaisDaUnidade}
        aoAbrirCidade={cidadeSelecionada && comZonas ? () => abrirCidade(cidadeSelecionada) : undefined}
        aoEscolherLocal={cid && nivel !== 'locais' ? (id) => atualizarBusca({ nivel: 'locais', mun: id }) : undefined}
        trilha={trilha}
        visao={visao}
        vitorias={vitorias}
        arquivo={resultado.dados}
        foco={foco}
        ausente={ausente}
        erro={resultado.erro && !ausente ? resultado.erro.message : null}
        temSelecao={!!mun}
        hrefCargo={hrefCargo}
        turnoPossivel={(t) => turnoDisponivel(cargo, abr, t, ano, cargo.municipal ? cid : null)}
        aoMudarTurno={(t) => atualizarBusca({ t: t === 2 ? '2' : null, foco: null })}
        aoFocar={(chave) => atualizarBusca({ foco: chave && params.get('foco') !== chave ? chave : null })}
        focoSoVitorias={focoSoVitorias}
        aoMudarFocoSoVitorias={(v) => atualizarBusca({ fv: v ? '1' : null })}
        coresEscolhidas={daltonico ? null : coresEscolhidas}
        aoEscolherCor={escolherCor}
        aoRestaurarCores={restaurarCores}
      />
    </div>
  );
}

function linhaVencedor(arq: ArquivoResultado, regs: ArquivoResultado['mun'][string][]) {
  const prop = arq.tipo === 'prop';
  const n = prop ? arq.partidos.length : arq.cands.length;
  const soma = new Array(n).fill(0);
  let validos = 0;
  for (const r of regs) {
    validos += r.t[3];
    (prop ? r.p! : r.c).forEach((v, i) => (soma[i] += v));
  }
  let idx = 0;
  for (let i = 1; i < n; i++) if (soma[i] > soma[idx]) idx = i;
  if (!validos || !soma[idx]) return 'Sem votos válidos';
  const quem = prop ? arq.partidos[idx].sg : arq.cands[idx].nome === arq.cands[idx].partido ? arq.cands[idx].partido : `${titulo(arq.cands[idx].nome)} (${arq.cands[idx].partido})`;
  return `${quem} · ${pct(soma[idx] / validos)}`;
}

