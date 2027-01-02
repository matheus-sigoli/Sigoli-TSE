'use client';
/**
 * Tela principal: filtros | mapa | painel.
 * Estado na URL: caminho = /{ano}/{abr}/{cargo}; busca = ?t=2&mun=3550308&reg=350001&foco=c:1&nivel=zonas
 * Visão da cidade: `cid` é a cidade (IBGE), `nivel` = zonas|bairros|locais e `mun` a unidade selecionada.
 */
import { formatarComposicao } from '@/lib/coligacao';
import { completarZonas } from '@/lib/zonasCheias';
import { useForaDaSoma, tirarCandidatosBR } from '@/lib/foraDaSoma';
import { unirVazios } from '@/lib/unirVazios';
import { contarImpugnados, temImpugnados } from '@/lib/contarImpugnados';
import dynamic from 'next/dynamic';
import { SEM_ELEICAO_GOVERNADOR } from '@/lib/semEleicao';
import { semEleicaoMunicipal } from '@/lib/semEleicaoMunicipal';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import {
  UFS_EXTINTAS, abrangenciaValida, anoGeoDe, cargoPorSlug, ehSuplementar, nomeAbrangencia, rotaDe, suplementar, turnoDisponivel,
  type ArquivoResultado, type ArquivoResumo, type CargoSlug, type Turno,
} from '@/lib/dominio';
import { pct, titulo, votos } from '@/lib/formato';
import { cenarioDe } from '@/lib/cenarios';
import { buscar, urlResultadoNivel, useArquivo, useUrbano,
  ArquivoAusente, lerNivel, naRegiao, useMalhaEstados, NOME_TIPO_REGIAO, nomeRegioesPais, regioesDoPais, continentesDe, continenteDe, nomeLista, useBairros, useLocais, useMalha, useMalhaCidade, useMalhaRegiao, useMunicipios, useRegioes, useResultado,
  type Local, type Nivel, type NivelArquivo,
} from '@/lib/dados';
import { agruparLocais, calcularVisao, CODIGO_UF, ufDoIbge, type Foco } from '@/lib/resultados';
import type { Titular } from './Painel';
import { definirAnoCores, definirCoresEscolhidas, NEUTRO, SEM_ELEICAO, SO_TOTAL, TRACO_FINO } from '@/lib/cores';
import { capitalDoEstado, capitalDoPais } from '@/lib/capitais';
import { montarCsv } from '@/lib/exportar';
import { caixaGeo } from '@/lib/projecao';
import { ELEICOES, abrDaPagina, cidadeHistorica, cidadesDataCross, fonteDoAno, soEstados, temCargo, temLocais, temPaginaUf, temZonas, zonasDeOutroAno } from '@/lib/anos';
import Filtros from './Filtros';
import { Alcas, useLarguras } from './Colunas';
import Painel, { malhaRV, textoVitorias } from './Painel';
import GeradorSlide, { normalizarChave, pastaLogo, type DadosSlide } from './GeradorSlide';
import Carregando from './Carregando';
import MapaWiki, { type CandidataWiki, type DadosInfobox } from './MapaWiki';
import { blocosDaLegenda, legendaWiki, rotuloFaixa, type LegendaTurno } from '@/lib/legendaWiki';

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

/** mapa por eleitores: do mais claro (menos eleitores) ao mais escuro */
const ESCALA_ELEITORES = ['#f2f0f7', '#dadaeb', '#bcbddc', '#9e9ac8', '#807dba', '#6a51a3', '#3f007d'];

export default function Explorador({ ano, abr: abrRota, cargo: cargoSlug }: { ano: number; abr: string; cargo: CargoSlug }) {
  const cargo = cargoPorSlug(cargoSlug)!;
  // eleição suplementar (ADR 0123): locais, bairros e áreas das zonas do cadastro de outro ano
  const anoGeo = anoGeoDe(ano, cargoSlug);
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  // vários estados juntos (no Brasil, ?ufs=sp,rj): a "UF" composta "sp+rj" (lib/dados.ts junta os arquivos de cada um)
  const ufsParam = abrRota === 'br' && !cargo.municipal ? params.get('ufs') : null;
  const ufsJuntos = useMemo(() => (ufsParam ? ufsParam.split(',').filter((u) => u in CODIGO_DA_UF && u.length === 2).sort() : []), [ufsParam]);
  const abr = ufsJuntos.length ? ufsJuntos.join('+') : abrRota;
  const composta = ufsJuntos.length > 0;
  const [, iniciarTransicao] = useTransition();

  const turnoPedido = (Number(params.get('t')) === 2 ? 2 : 1) as Turno;
  // eleição municipal: o 2º turno de Prefeito é por cidade (?cid=)
  const cidPedida = params.get('cid');
  const turno: Turno = turnoDisponivel(cargo, abrRota, turnoPedido, ano, cargo.municipal ? cidPedida : null) ? turnoPedido : 1;
  // seleção: uma unidade (?mun=id) ou várias somadas com shift + clique (?mun=id1,id2,...)
  const munParam = params.get('mun');
  const selecao = useMemo(() => (munParam ? munParam.split(',').filter(Boolean) : []), [munParam]);
  const mun = selecao.length === 1 ? selecao[0] : null;
  const multi = selecao.length > 1;
  // "Somar vários": no celular não há shift; com o modo ligado, cada toque põe ou tira a unidade da soma
  const [modoSoma, setModoSoma] = useState(false);
  const reg = params.get('reg');
  // cidades escolhidas no estado (?cids=ibge1,ibge2), sem ser uma região do IBGE: vistas juntas por bairros ou locais
  const cidsParam = abr !== 'br' && abr !== 'exterior' ? params.get('cids') : null;
  const cidadesEscolhidas = useMemo(() => (cidsParam ? cidsParam.split(',').filter(Boolean) : null), [cidsParam]);
  // só os locais de votação dos bairros escolhidos (?bai=id1,id2), na cidade ou nas cidades vistas juntas
  const baiParam = params.get('bai');
  const bairrosFiltro = useMemo(() => (baiParam ? new Set(baiParam.split(',').filter(Boolean)) : null), [baiParam]);
  const foco = lerFoco(params.get('foco'));
  // ?cor=eleitores: o mapa pintado pela quantidade de eleitores (mais escuro = mais eleitores), não pelo vencedor
  const mapaEleitores = params.get('cor') === 'eleitores';
  // só o vencedor (ADR 0129): cor cheia, sem degradê; junta mapas com e sem a porcentagem
  const soVencedor = params.get('cor') === 'vencedor';
  // só a área urbana dos municípios (ADR 0107)
  const soUrbano = params.get('urb') === '1';
  // bairros sem local de votação juntos do vizinho com resultado (?unir=1, ADR 0089)
  const unirBairros = params.get('unir') === '1';
  // candidatos impugnados com os votos contados nos válidos (?impugnados=1, ADR 0088)
  const contarImp = params.get('impugnados') === '1';
  const focoSoVitorias = params.get('fv') === '1';
  // visão da cidade (duplo clique num município): ?cid={ibge}&nivel=zonas|bairros|locais
  // o DF é um município só (Brasília): abre direto na visão da cidade, com as zonas do DF.svg (ADR 0013)
  // UF de uma cidade só: o DF (Brasília; até 1959, a cidade do Rio) e a Guanabara (a cidade do Rio, 1960–1974; ADR 0119)
  const CIDADE_UNICA: Record<string, string> = { df: ano < 1960 ? '3304557' : '5300108', gb: '3304557' };
  // eleição antiga de uma cidade só (ADR 0099, São Paulo 1953–1992; ADR 0100, Rio 1985–1996 e Guanabara 1962/1965):
  // abre direto nela, nos níveis da fonte
  const historica = cidadeHistorica(ano, cargoSlug, abr);
  // cargo não municipal num estado que existe (1945, Presidente em São Paulo, ADR 0104): o estado abre normal e só a
  // cidade tem o detalhe da época, ao clicar nela
  const soCidadeHist = !!historica && !cargo.municipal && !(historica.uf in UFS_EXTINTAS);
  const cidadeHist = historica && historica.niveis.length && abr === historica.uf && (!soCidadeHist || params.get('cid') === historica.ibge) ? historica : null;
  const cidadeUnica = CIDADE_UNICA[abr] ?? (soCidadeHist ? null : cidadeHist?.ibge) ?? null;
  // ano sem zonas: só municípios, sem visão da cidade (1994: zonas só no Presidente, nas 17 UFs da votação por seção)
  const zonasEstado = temZonas(ano, cargoSlug, abr);
  const comZonasAno = zonasEstado || soCidadeHist;
  // zonas do estado no mesmo cargo (1974–1982, São Paulo, ADR 0115): continuam no estado; a capital abre a cidade da época
  const comZonas = zonasEstado || (soCidadeHist && !!cidadeHist);
  const cid0 = abr !== 'br' && abr !== 'exterior' && !composta && comZonasAno ? (cidadeHist ? cidadeHist.ibge : soCidadeHist ? null : params.get('cid') ?? cidadeUnica) : null;
  // 1996 (ADR 0111): só as cidades que o DataCross tem por zona ou local abrem na visão da cidade
  const listaDC = cidadesDataCross(ano, cargoSlug, turno);
  const cid = cid0 && listaDC && !listaDC.includes(cid0) ? null : cid0;
  const nivelUrl = lerNivel(params.get('nivel'), abr, !!cid, !cid && comZonas, !cid && comZonas && !!(reg || cidsParam));
  // ano sem locais (1998): a cidade abre por zonas (sem locais, sem bairros)
  // eleição municipal: no estado só há municípios (zonas, bairros e locais ficam na visão da cidade, arquivo da cidade)
  const nivel: Nivel = cidadeHist && cid ? ((cidadeHist.niveis as Nivel[]).includes(nivelUrl) ? nivelUrl : cidadeHist.niveis[0])
    : !comZonas || (cargo.municipal && !cid) ? 'municipios' : (nivelUrl === 'locais' || nivelUrl === 'bairros') && !temLocais(ano, cargo.slug, abr, cid) ? (cid ? 'zonas' : 'municipios') : nivelUrl;
  // micro ou mesorregião vista por locais de votação: os locais de todas as cidades dela num mapa só
  // locais de votação sem a cidade aberta: o estado inteiro ou a região escolhida (ADR 0025)
  const regiaoLocais = !cid && nivel === 'locais' && abr !== 'br' && abr !== 'exterior';
  // região ou cidades escolhidas vistas por bairros: os bairros de cada cidade num mapa só
  const regiaoBairros = !cid && nivel === 'bairros' && abr !== 'br' && abr !== 'exterior' && !cargo.municipal;
  const regiaoNivel = regiaoLocais || regiaoBairros;
  // Brasil por estado (?det=uf): uma área por UF, com o resultado do estado inteiro (anos antigos, sem todos os
  // municípios; ou anos só com o resultado por estado, `soEstados`)
  const soUf = soEstados(ano, cargoSlug);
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
      // República Velha (ADR 0098): estado sem página do cargo no ano (sem eleição ou sem resultado): o Brasil
      // eleição suplementar (ADR 0123): só a UF dela
      if (!temPaginaUf(ano, novoCargo, novaAbr)) novaAbr = ehSuplementar(novoCargo) ? abrDaPagina(ano, novoCargo, novaAbr) : 'br';
      iniciarTransicao(() => router.push(`${rotaDe(novaAbr, novoCargo, ano)}${q ? `?${q}` : ''}`, { scroll: false }));
    },
    [cargoSlug, turno, router, nivel, cid, ano],
  );
  const hrefCargo = useCallback(
    (c: CargoSlug) => {
      const destino = cargoPorSlug(c)!;
      const hDestino = destino.municipal ? (cidadeHistorica(ano, c, abr) ?? cidadeHistorica(ano, c)) : null;
      // UF extinta (Guanabara): só o cargo da cidade dela; os outros vão para o Brasil
      const a = ehSuplementar(c) ? abrDaPagina(ano, c, abr) : hDestino ? hDestino.uf : (abr === 'exterior' && c !== 'presidente') || composta || (abr in UFS_EXTINTAS && !cidadeHistorica(ano, c, abr)) || soEstados(ano, c) ? 'br' : abr;
      const p = new URLSearchParams();
      if (composta) p.set('ufs', ufsJuntos.join(','));
      if (turno === 2 && turnoDisponivel(destino, a, 2, ano)) p.set('t', '2');
      if (cid && a === abr) p.set('cid', cid);
      if (porEstado && a === 'br' && !soUf && !soEstados(ano, c)) p.set('det', 'uf');
      if (nivel !== 'municipios' && a === abr) p.set('nivel', nivel);
      const q = p.toString();
      return `${rotaDe(a, c, ano)}${q ? `?${q}` : ''}`;
    },
    [abr, turno, nivel, cid, ano, porEstado, soUf, composta, ufsJuntos],
  );
  // outro ano: mesmo cargo, lugar e nível; a seleção (mun, foco) é do arquivo do ano e fica para trás
  const hrefAno = useCallback(
    (outro: number) => {
      const p = new URLSearchParams();
      if (turno === 2 && turnoDisponivel(cargo, abr, 2, outro)) p.set('t', '2');
      // a cidade continua aberta (na eleição municipal antiga, a cidade que abre sozinha também: São Paulo em 2024)
      if (cid && (cid !== CIDADE_UNICA[abr] || cidadeHist)) p.set('cid', cid);
      if (nivel !== 'municipios') p.set('nivel', nivel);
      if (porEstado && !soUf) p.set('det', 'uf');
      // ano com a eleição municipal de uma cidade só (ADR 0099): o cargo municipal vai para o estado dela
      const hOutro = cargo.municipal && temCargo(outro, cargoSlug) ? (cidadeHistorica(outro, cargoSlug, abr) ?? cidadeHistorica(outro, cargoSlug)) : null;
      if (hOutro && hOutro.uf !== abr) return `${rotaDe(hOutro.uf, cargoSlug, outro)}${hOutro.niveis.length ? `?cid=${hOutro.ibge}` : ''}`;
      // UF extinta (Guanabara, ADR 0100): o outro ano sem a cidade dela no cargo vai para o Brasil
      if (abr in UFS_EXTINTAS && !cidadeHistorica(outro, cargoSlug, abr)) return rotaDe('br', temCargo(outro, cargoSlug) ? cargoSlug : 'presidente', outro);
      if (composta) {
        // vários estados juntos: o mesmo recorte no outro ano (se o ano tiver o cargo)
        p.set('ufs', ufsJuntos.join(','));
        const q0 = p.toString();
        return temCargo(outro, cargoSlug) && !soEstados(outro, cargoSlug) ? `${rotaDe('br', cargoSlug, outro)}?${q0}` : rotaDe('br', 'presidente', outro);
      }
      const q = p.toString();
      // ano só por estado: sempre o Brasil, no mesmo cargo se o ano tiver, senão no primeiro cargo dele
      if (soEstados(outro, cargoSlug)) {
        const so = temCargo(outro, cargoSlug) ? cargoSlug : (ELEICOES.find((e) => e.ano === outro)?.soCargos?.[0] ?? 'presidente');
        return rotaDe('br', so as CargoSlug, outro);
      }
      // 1998 não tem Presidente: vai para Governador (no Brasil, São Paulo); 1989 só tem Presidente
      // República Velha (ADR 0098): o estado sem eleição do cargo naquele ano não tem página: o Brasil
      if (temCargo(outro, cargoSlug) && abr !== 'br' && !temPaginaUf(outro, cargoSlug, abr)) return ehSuplementar(cargoSlug) ? rotaDe(abrDaPagina(outro, cargoSlug, abr), cargoSlug, outro) : rotaDe('br', cargoSlug, outro);
      if (!temCargo(outro, cargoSlug)) {
        // Presidente indireto da ditadura (ADR 0150): só o Brasil por estado
        if (temCargo(outro, 'presidente')) return soEstados(outro, 'presidente') ? rotaDe('br', 'presidente', outro) : `${rotaDe(abr, 'presidente', outro)}${q ? `?${q}` : ''}`;
        // anos só com outro cargo (1978: Senador; 1982: Governador): o primeiro cargo do ano, na mesma abrangência
        const so = ELEICOES.find((e) => e.ano === outro)?.soCargos?.[0];
        if (so) {
          const destino = cargoPorSlug(so)!;
          const hSo = destino.municipal ? (cidadeHistorica(outro, so, abr) ?? cidadeHistorica(outro, so)) : null;
          if (hSo) return `${rotaDe(hSo.uf, so as CargoSlug, outro)}${hSo.niveis.length ? `?cid=${hSo.ibge}` : ''}`;
          // eleição suplementar (ADR 0123): a UF dela
          if (ehSuplementar(so)) return rotaDe(abrDaPagina(outro, so, abr), so as CargoSlug, outro) + (suplementar(outro, so)?.turnos.includes(2) ? '?t=2' : '');
          // eleição municipal: a mesma cidade continua aberta (o DF não tem eleição municipal: vai para o Brasil)
          const a = abr === 'exterior' || !abrangenciaValida(abr, destino) ? 'br' : abr;
          const q2 = destino.municipal && cid && a === abr && cid !== cidadeUnica ? `?cid=${cid}${nivel !== 'municipios' ? `&nivel=${nivel}` : ''}` : '';
          return rotaDe(a, so as CargoSlug, outro) + q2;
        }
        return `${rotaDe(abr === 'br' || abr === 'exterior' ? 'sp' : abr, 'governador', outro)}${q ? `?${q}` : ''}`;
      }
      return `${rotaDe(abr, cargoSlug, outro)}${q ? `?${q}` : ''}`;
    },
    [abr, cargo, cargoSlug, turno, nivel, cid, cidadeHist, porEstado, soUf, composta, ufsJuntos],
  );

  // ---- dados
  // Na visão da cidade, cada nível tem seu arquivo por UF: zonas-cidade, bairros ou locais (ADRs 0009 e 0011)
  const nivelArquivo: NivelArquivo = porEstado ? 'estados' : cid ? (nivel === 'zonas' ? 'zonas-cidade' : nivel === 'locais' ? 'locais' : 'bairros') : regiaoLocais ? 'locais' : regiaoBairros ? 'bairros' : nivel === 'zonas' ? 'zonas-cidade' : 'municipios';
  // eleição municipal e eleição antiga de uma cidade só (também a Guanabara, ADR 0100): o arquivo da cidade
  const daCidade = cargo.municipal || !!cidadeHist;
  const resultadoBruto = useResultado(ano, cargoSlug, turno, abr, nivelArquivo, daCidade ? cid : null);
  // candidatos desmarcados (ADR 0066, majoritário): saem da soma e do mapa; as cores seguem o arquivo do estado, intacto
  const fds = useForaDaSoma<string>(`${ano}:${cargoSlug}:${turno}:${abr}:${cid ?? ''}`);
  // duas versões do mapa (ADR 0128): a segunda (?cen=2) tira um candidato de partido incerto
  const cenario = cenarioDe(ano, cargoSlug, abr);
  const cen2 = !!cenario && params.get('cen') === '2';
  const fora = useMemo(() => (cen2 ? new Set([...fds.fora, cenario!.tirar]) : fds.fora), [cen2, cenario, fds.fora]);
  const resultado = useMemo(() => {
    const dados = contarImp ? contarImpugnados(resultadoBruto.dados) : resultadoBruto.dados;
    return fora.size ? { ...resultadoBruto, dados: tirarCandidatosBR(dados, fora) } : dados === resultadoBruto.dados ? resultadoBruto : { ...resultadoBruto, dados };
  }, [resultadoBruto, fora, contarImp]);
  // arquivo do mapa do estado: a ordem das cores sai dele, para cada candidato ter a mesma cor em todos os níveis
  // (eleição municipal: na cidade, os candidatos são só os dela; a ordem das cores sai do arquivo da cidade)
  const resultadoEstado = useResultado(ano, cargoSlug, turno, abr, daCidade && cid ? nivelArquivo : 'municipios', daCidade ? cid : null);
  const malhaUf = useMalha(anoGeo, abr, 'municipios');
  const malhaZonas = useMalha(anoGeo, !cid && nivel === 'zonas' && abr !== 'br' && abr !== 'exterior' ? abr : '', 'zonas');
  const malhaEstados = useMalhaEstados(ano, porEstado);
  // nome da UF na época (Território do Guaporé, Município Neutro…), da própria malha dos estados
  const nomeEstado = useCallback(
    (uf: string) => {
      const f = malhaEstados.dados?.municipios.features.find((x) => String(x.id) === uf);
      return (f?.properties as { n?: string } | null)?.n ?? nomeAbrangencia(uf);
    },
    [malhaEstados.dados],
  );
  const malhaCidade = useMalhaCidade(anoGeo, cid ? abr : null, cid, cid ? (nivel as 'zonas' | 'bairros' | 'locais') : 'bairros');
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
    // cidades escolhidas (as que existem na malha do ano)
    if (cidadesEscolhidas && !cid && malhaUf.dados) {
      const existe = new Set(malhaUf.dados.municipios.features.map((f) => String((f.properties as { id?: string } | null)?.id ?? f.id)));
      const ids = cidadesEscolhidas.filter((i) => existe.has(i));
      return ids.length ? ids.sort() : null;
    }
    // locais do estado inteiro: todas as cidades
    if (!reg && regiaoLocais && malhaUf.dados) return malhaUf.dados.municipios.features.map((f) => String((f.properties as { id?: string } | null)?.id ?? f.id)).sort();
    if (!reg || cid || !malhaUf.dados || abr === 'exterior') return null;
    // no Brasil só as grandes regiões; nos estados, as do IBGE (precisam do regioes.json)
    if (abr === 'br' ? !regioesDoPais(reg) : !regioes.dados) return null;
    const ids = malhaUf.dados.municipios.features.map((f) => String((f.properties as { id?: string } | null)?.id ?? f.id)).filter((i) => naRegiao(regioes.dados, i, reg));
    return ids.length ? ids.sort() : null;
  }, [reg, cid, regioes.dados, malhaUf.dados, abr, nivel, porEstado, malhaEstados.dados, regiaoLocais, cidadesEscolhidas]);
  const chaveRegiao = cidsParam ? `c:${cidsParam}` : reg || 'estado';
  const malhaRegiao = useMalhaRegiao(anoGeo, regiaoNivel ? abr : null, chaveRegiao, regiaoNivel ? cidadesRegiao : null, regiaoBairros ? 'bairros' : 'locais');
  // a visão por locais ou bairros (cidade ou região) usa a mesma malha montada: áreas, círculos e fundo
  const malhaLocaisBruta = cid ? malhaCidade : regiaoNivel ? malhaRegiao : null;
  // eleição municipal antiga (ADR 0099): sem cadastro de bairros e locais do ano; as unidades e os nomes vêm do arquivo
  const bairros = useBairros(anoGeo, (cid || regiaoNivel) && !cidadeHist ? abr : null);
  const locais = useLocais(anoGeo, (nivel === 'zonas' || cid || regiaoNivel) && !cidadeHist ? abr : null);
  // locais de votação dos bairros escolhidos (?bai=): ids dos locais, na cidade aberta ou nas cidades da região
  const locaisDosBairros = useMemo(() => {
    if (!bairrosFiltro || nivel !== 'locais' || !locais.dados) return null;
    const cidades = cid ? [cid] : cidadesRegiao ?? [];
    return new Set(cidades.flatMap((c) => locais.dados!.porCidade.get(c) ?? []).filter((l) => bairrosFiltro.has(l.idBairro)).map((l) => l.id));
  }, [bairrosFiltro, nivel, locais.dados, cid, cidadesRegiao]);
  // com bairros escolhidos, o mapa mostra só as áreas (ou círculos) dos locais deles
  const malhaLocais = useMemo(() => {
    if (!malhaLocaisBruta || !locaisDosBairros) return malhaLocaisBruta;
    const d = malhaLocaisBruta.dados;
    if (!d) return malhaLocaisBruta;
    const fica = (f: GeoJSON.Feature) => {
      const id = String(f.id);
      return locaisDosBairros.has(id) || ((f.properties as { inclui?: string[] } | null)?.inclui ?? []).some((i) => locaisDosBairros.has(i));
    };
    const municipiosF = { type: 'FeatureCollection' as const, features: d.malha.municipios.features.filter(fica) };
    const pontosF = { type: 'FeatureCollection' as const, features: d.pontos.features.filter(fica) };
    const juntas = [...municipiosF.features, ...pontosF.features];
    const bbox = juntas.length ? caixaGeo({ type: 'FeatureCollection', features: juntas }) : d.malha.bbox;
    return { ...malhaLocaisBruta, dados: { ...d, malha: { ...d.malha, municipios: municipiosF, bbox }, pontos: pontosF } };
  }, [malhaLocaisBruta, locaisDosBairros]);
  // zonas do estado em anos antigos (ADR 0073): cidades sem zona desenhada e pedaços da cidade da época, completados
  const malhaZonasCheia = useMemo(() => {
    const z = malhaZonas.dados, r = resultadoBruto.dados?.mun as Record<string, { t?: number[] }> | undefined;
    return z && r ? completarZonas(z, r) : z;
  }, [malhaZonas.dados, resultadoBruto.dados]);
  const podeUrbano = !porEstado && !cid && nivel === 'municipios' && abr.length === 2 && abr !== 'br' && !regiaoNivel;
  // na cidade aberta (ADR 0116): a mancha urbana dela recorta o mapa (zonas, bairros ou locais), sem a zona rural
  const podeUrbanoCidadeUf = !!cid && abr.length === 2 && abr !== 'br' && abr !== 'exterior';
  const urbano = useUrbano((soUrbano && podeUrbano) || podeUrbanoCidadeUf ? abr : null);
  const urbanoDaCidade = useMemo(() => (podeUrbanoCidadeUf && urbano.dados ? urbano.dados.features.find((f) => String(f.id) === cid)?.geometry ?? null : null), [podeUrbanoCidadeUf, urbano.dados, cid]);
  // com «só a área urbana»: as áreas pintadas são as manchas urbanas (id = município); os municípios ficam de fundo
  const malhaUrbana = useMemo(() => {
    if (!urbano.dados || !malhaEstado) return null;
    const ids = new Set(malhaEstado.municipios.features.map((f) => String(f.id)));
    return { municipios: { type: 'FeatureCollection' as const, features: urbano.dados.features.filter((f) => ids.has(String(f.id))) }, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: malhaEstado.bbox };
  }, [urbano.dados, malhaEstado]);
  const malha = porEstado ? { dados: malhaEstados.dados, carregando: malhaEstados.carregando }
    : malhaUrbana && soUrbano && podeUrbano ? { dados: malhaUrbana, carregando: false }
    : malhaLocais
      ? { dados: malhaLocais.dados?.malha ?? null, carregando: malhaLocais.carregando || (regiaoNivel && !cidadesRegiao) }
      : !cid && nivel === 'zonas' && abr !== 'br' && abr !== 'exterior' ? { dados: malhaZonasCheia, carregando: malhaZonas.carregando }
      : { dados: malhaEstado, carregando: malhaUf.carregando };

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
  const nomeCidade = (ibge: string) => (ibge === CIDADE_UNICA[abr] ? nomeAbrangencia(abr) : titulo(indiceMunicipios.porIbge.get(ibge)?.nome ?? 'Cidade'));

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
    if (!cidadesRegiao || !(reg || cidadesEscolhidas)) return null;
    if (nivel === 'municipios') return new Set(cidadesRegiao);
    // zonas do estado com região: as zonas das cidades dela
    if (nivel === 'zonas' && !cid && malhaZonas.dados) {
      const cs = new Set(cidadesRegiao);
      return new Set(malhaZonas.dados.municipios.features.filter((f) => cs.has(String(f.properties?.ibge))).map((f) => String(f.id)));
    }
    return null;
  }, [nivel, cidadesRegiao, reg, cid, malhaZonas.dados, cidadesEscolhidas]);
  // zonas por cidade: quantas a cidade tem (uma só = o município inteiro, com o nome dele)
  const zonasPorCidade = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of malhaZonas.dados?.municipios.features ?? []) { const i = String(f.properties?.ibge); m.set(i, (m.get(i) ?? 0) + 1); }
    return m;
  }, [malhaZonas.dados]);
  // locais de votação da região (visão da região por locais)
  const locaisRegiao = useMemo(
    () => (regiaoLocais && cidadesRegiao && locais.dados
      ? cidadesRegiao.flatMap((c) => locais.dados!.porCidade.get(c) ?? []).filter((l) => !locaisDosBairros || locaisDosBairros.has(l.id))
      : null),
    [regiaoLocais, cidadesRegiao, locais.dados, locaisDosBairros],
  );
  // bairros da região ou das cidades escolhidas (visão por bairros)
  const bairrosRegiao = useMemo(
    () => (regiaoBairros && cidadesRegiao && bairros.dados ? cidadesRegiao.flatMap((c) => bairros.dados!.porCidade.get(c) ?? []) : null),
    [regiaoBairros, cidadesRegiao, bairros.dados],
  );
  // nomes das cidades escolhidas: "Osasco, Barueri e Carapicuíba" (com muitas, "… e mais 4")
  const nomeCidadesEscolhidas = useMemo(() => {
    if (!cidadesRegiao || !cidadesEscolhidas) return null;
    const n = cidadesRegiao.map((i) => titulo(municipios.dados?.find((m) => m.ibge === i)?.nome ?? i));
    return n.length > 4 ? `${n.slice(0, 3).join(', ')} e mais ${n.length - 3}` : nomeLista(n.map((nome) => ({ nome })));
  }, [cidadesRegiao, cidadesEscolhidas, municipios.dados]);
  const regPais = abr === 'br' ? regioesDoPais(reg) : null;
  const nomeRegiao = nomeCidadesEscolhidas ?? (regPais ? nomeRegioesPais(regPais) : contsExt ? nomeLista(contsExt) : reg ? regioes.dados?.regioes[reg]?.nome ?? null : null);
  const tipoRegiao = nomeCidadesEscolhidas ? 'Cidades escolhidas'
    : regPais ? (regPais.length > 1 ? 'Regiões do país' : 'Região do país')
    : contsExt ? (contsExt.length > 1 ? 'Continentes e regiões do mundo' : 'Continente ou região do mundo')
    : reg && regioes.dados?.regioes[reg] ? NOME_TIPO_REGIAO[regioes.dados.regioes[reg].tipo] : '';

  // unidades (zona/bairro/local) da cidade aberta
  const unidadesDaCidade = useMemo(() => {
    if (!cid) return null;
    // eleição municipal antiga: os distritos da época ("{ibge}-d-..."), com ou sem área no mapa, estão no arquivo
    if (cidadeHist && nivel === 'bairros') {
      const arq = resultado.dados;
      return new Set(arq && !arq.resumo ? Object.keys(arq.mun).filter((k) => k.startsWith(`${cid}-d-`)) : []);
    }
    if (nivel === 'bairros') return new Set((bairros.dados?.porCidade.get(cid) ?? []).map((b) => b.id));
    if (nivel === 'locais') return new Set((locais.dados?.porCidade.get(cid) ?? []).map((l) => l.id).filter((id) => !locaisDosBairros || locaisDosBairros.has(id)));
    // zonas: todas as zonas da cidade no arquivo de resultados, mesmo as sem desenho (zona extinta depois, sem
    // local com ponto conhecido) — o total da cidade fica igual nas visões Zonas e Locais
    const ids = new Set((malhaCidade.dados?.malha.municipios.features ?? []).map((f) => String(f.id)));
    const arq = resultado.dados;
    // (só ids de zona, "{ibge}-{zona}": no arquivo de uma cidade da eleição municipal também há "{ibge}-t-nome" de bairro)
    const ehZona = new RegExp(`^${cid}-\\d+$`);
    if (arq && !arq.resumo) for (const k of Object.keys(arq.mun)) if (ehZona.test(k)) ids.add(k);
    return ids;
  }, [cid, nivel, bairros.dados, locais.dados, malhaCidade.dados, resultado.dados, locaisDosBairros, cidadeHist]);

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
    if (regiaoBairros) return new Set((bairrosRegiao ?? []).map((b) => b.id));
    return municipiosRegiao;
  }, [mun, multi, selecao, abr, cid, unidadesDaCidade, municipiosRegiao, indiceMunicipios, regiaoLocais, locaisRegiao, exteriorRegiao, regiaoBairros, bairrosRegiao]);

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

  // Presidente e Vice nos anos de resumo (1950–1960, ADR 0134): o mapa continua o do resumo por município, mas o painel
  // mostra os candidatos (foto, %, votos, vitórias) pelo resultado nacional, a soma dos estados (estados.json)
  const nacResumo = abr === 'br' && !porEstado && !cid && (cargoSlug === 'presidente' || cargoSlug === 'vice-presidente') && !!resultado.dados?.resumo;
  const estadosNac = useArquivo<ArquivoResultado | ArquivoResumo>(nacResumo ? () => buscar<ArquivoResultado | ArquivoResumo>(urlResultadoNivel(ano, cargoSlug, turno, 'br', 'estados')) : null, `nac:${ano}:${cargoSlug}:${turno}:${nacResumo}`);
  const nac = nacResumo && estadosNac.dados && !estadosNac.dados.resumo ? estadosNac.dados : null;
  // estado sem arquivo próprio (o mapa vem do br.json, muitas vezes só com o vencedor por município, ADR 0143): os
  // candidatos e os votos do painel e do slide vêm do resultado do estado em estados.json (Wikipédia/acervo/TSE)
  const ufParcial = abr.length === 2 && abr !== 'br' && !cid && !porEstado && (cargoSlug === 'presidente' || cargoSlug === 'vice-presidente') && !!resultado.dados && (resultado.dados.resumo || resultado.dados.abr === 'br');
  const estadosUf = useArquivo<ArquivoResultado | ArquivoResumo>(ufParcial ? () => buscar<ArquivoResultado | ArquivoResumo>(urlResultadoNivel(ano, cargoSlug, turno, 'br', 'estados')) : null, `ufp:${ano}:${cargoSlug}:${turno}:${ufParcial}`);
  const nacUf = useMemo(() => {
    const e = ufParcial ? estadosUf.dados : null;
    if (!e || e.resumo) return null;
    const t = e.mun[abr] as { t: number[]; c: number[] } | undefined;
    if (!t || !t.c.some((x) => x > 0)) return null;
    return { ...e, abr, total: { ...e.total, t: t.t, c: t.c, p: [] }, mun: { [abr]: t } } as unknown as ArquivoResultado;
  }, [ufParcial, estadosUf.dados, abr]);
  // região, município ou seleção escolhidos dentro do estado (ADR 0154): o painel soma o recorte no próprio arquivo, se
  // ele tiver votos ali; o total do estado (estados.json) só vale para o estado inteiro ou recorte sem votos (parcial)
  const recorteComVotos = useMemo(() => {
    const r = resultado.dados;
    if (!recorteMunicipios || !r || r.resumo) return false;
    for (const k of recorteMunicipios) { const x = r.mun[k]; if (x && !x.q) return true; }
    return false;
  }, [recorteMunicipios, resultado.dados]);
  const nacUfPainel = recorteComVotos ? null : nacUf;
  const arquivoPainel = nac ?? nacUfPainel ?? resultado.dados;
  // titular do cargo na eleição (ADR 0138): public/data/{ano}/titulares.json
  const titularesAno = useArquivo<Record<string, Record<string, Titular[]>>>(() => buscar<Record<string, Record<string, Titular[]>>>(`/data/${ano}/titulares.json`).catch(() => ({})), `titulares:${ano}`);
  const ondeTitular = cargoSlug === 'presidente' ? 'br' : cargoSlug === 'prefeito' ? (cid ?? (mun && !multi ? mun : null)) : abr.length === 2 && abr !== 'br' ? abr : null;
  const titulares = ondeTitular ? titularesAno.dados?.[cargoSlug]?.[ondeTitular] ?? null : null;
  // Senado (ADR 0145): o slide mostra o governador eleito na mesma eleição no lugar do titular (2º turno, se houve);
  // sem governador eleito nos dados (eleição indireta, outro ano), não mostra ninguém
  const ufGov = cargoSlug === 'senador' && abr.length === 2 && abr !== 'br' ? abr : null;
  const govEleito = useArquivo<{ nome: string; partido?: string } | null>(ufGov ? async () => {
    for (const t of [2, 1]) {
      let d: ArquivoResultado;
      try { d = await buscar<ArquivoResultado>(`/data/${ano}/governador/${t}/${ufGov}.json`); } catch { continue; }
      const c = (d.cands ?? []).find((x) => (x as { eleito?: boolean }).eleito);
      return c ? { nome: c.nome, partido: c.partido } : null;
    }
    return null;
  } : null, `goveleito:${ano}:${ufGov ?? '-'}`);

  const visao = useMemo(() => {
    if (!resultado.dados) return null;
    // resumo (1950–1960): o nacional pelo estados.json; no estado sem arquivo próprio, o total dele (ADR 0143)
    const nacR = nac ?? (resultado.dados.resumo ? nacUf : null);
    if (nacR && resultado.dados.resumo) {
      definirAnoCores(ano);
      definirCoresEscolhidas(coresEscolhidas);
      const r = resultado.dados;
      const focoNac = foco && foco.tipo === 'c' && foco.idx < nacR.cands.length ? foco : null;
      const vNac = calcularVisao(nacR, { abr: 'br', municipios: null, ano }, { daltonico, foco: null, municipios: municipios.dados ?? undefined });
      const v = calcularVisao(r, { abr, municipios: recorteMunicipios, ano }, { daltonico, foco: null, soVencedor, municipios: municipios.dados ?? undefined });
      const idxDo = (partido: string) => nacR.cands.findIndex((c: { partido: string }) => c.partido === partido);
      const vencedores = new Map<string, string>();
      for (const [k, x] of Object.entries(r.mun)) {
        const i = idxDo(r.partidos[(x as unknown as number[])[0]]);
        if (i >= 0) vencedores.set(k, `c:${i}`);
      }
      let cores = v.cores;
      if (focoNac) {
        // concorrente escolhido: os municípios em que ele venceu, na cor do mapa; o resto em cinza
        cores = new Map(v.cores);
        for (const k of cores.keys()) if (vencedores.has(k) && vencedores.get(k) !== `c:${focoNac.idx}`) cores.set(k, NEUTRO['30']);
      }
      return { ...vNac, cores, legenda: v.legenda, parciais: v.parciais, corEstado: v.corEstado, vencedores, eleitosPorUf: v.eleitosPorUf };
    }
    if (nacUf && !resultado.dados.resumo && !recorteComVotos) {
      // o mapa (parcial) pelo br.json no recorte do estado; os candidatos pelo total do estado
      definirAnoCores(ano);
      definirCoresEscolhidas(coresEscolhidas);
      const r = resultado.dados;
      const vUf = calcularVisao(nacUf, { abr: 'br', municipios: null, ano }, { daltonico, foco: null, municipios: municipios.dados ?? undefined });
      const v = calcularVisao(r, { abr, municipios: recorteMunicipios, ano }, { daltonico, foco: null, soVencedor, municipios: municipios.dados ?? undefined });
      // as chaves «c:i» do br.json viram as do estados.json (mesmo id do candidato)
      const idx = new Map(r.cands.map((c, i) => [`c:${i}`, `c:${nacUf.cands.findIndex((x) => x.id === c.id || (x.nome === c.nome && x.partido === c.partido))}`]));
      const vencedores = v.vencedores ? new Map([...v.vencedores].map(([k, ch]) => [k, idx.get(ch) ?? ch])) : undefined;
      return { ...vUf, cores: v.cores, legenda: v.legenda, parciais: v.parciais, corEstado: v.corEstado, vencedores };
    }
    // o foco aponta para índices do arquivo atual; ignora se não couber
    const arq = !resultado.dados.resumo && gruposAreas.size ? agruparLocais(resultado.dados, gruposAreas) : resultado.dados;
    const focoValido = foco && !arq.resumo && (foco.tipo === 'c' ? foco.idx < arq.cands.length : foco.idx < arq.partidos.length) ? foco : null;
    const base = resultadoEstado.dados;
    const totalCores = base && !base.resumo ? { c: base.total.c, p: base.total.p, pintam: base.pintam } : undefined;
    definirAnoCores(ano);
    definirCoresEscolhidas(coresEscolhidas);
    const v = calcularVisao(arq, { abr, municipios: recorteMunicipios, ano }, { daltonico, foco: focoValido, focoSoVitorias, soVencedor, municipios: municipios.dados ?? undefined, totalCores });
    // por estado, com grandes regiões escolhidas: a lista de eleitos só das UFs delas
    if (porEstado && v.eleitosPorUf && recorteMunicipios) v.eleitosPorUf = Object.fromEntries(Object.entries(v.eleitosPorUf).filter(([uf]) => recorteMunicipios.has(uf)));
    return v;
  }, [resultado.dados, resultadoEstado.dados, gruposAreas, abr, recorteMunicipios, daltonico, foco, focoSoVitorias, municipios.dados, ano, coresEscolhidas, porEstado, soVencedor, nac, nacUf, recorteComVotos]);

  // ---- nomes
  // nomes das zonas e distritos da época (eleição municipal antiga, ADR 0099)
  const nomesArquivo = (resultado.dados as { nomes?: Record<string, string> } | null)?.nomes;
  const nomeUnidade = (id: string): string => {
    if (nomesArquivo?.[id]) return nomesArquivo[id];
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
    // bairros sem local de votação: com o vizinho de maior divisa que tem resultado (?unir=1)
    if (unirBairros && nivel === 'bairros' && malha.dados && visao?.cores?.size) {
      for (const [i, z] of unirVazios(malha.dados.municipios.features, new Set(visao.cores.keys()))) if (!m.has(i)) m.set(i, z);
    }
    return m;
  }, [malha.dados, juntosArquivo, porEstado, unirBairros, nivel, visao?.cores]);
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
  // Prefeito e Vereador (ADR 0125): município que não teve eleição no ano (o DF, Fernando de Noronha, prefeito nomeado,
  // eleição noutro ano...) fica em preto, com o motivo na dica; não é "sem resultado"
  const semEleicaoMun = useMemo(() => (cargo.municipal && !porEstado ? semEleicaoMunicipal(ano) : null), [cargo.municipal, porEstado, ano]);
  // mapa por eleitores: 7 faixas pelos quantis do eleitorado das unidades na tela (sem eleitorado, o comparecimento)
  const eleitoresMapa = useMemo(() => {
    const a = resultado.dados;
    if (!mapaEleitores || !a || a.resumo) return null;
    const arq = gruposAreas.size ? agruparLocais(a, gruposAreas) : a;
    // as faixas saem das áreas desenhadas (os círculos de bairros e locais sem área usam as mesmas faixas)
    const areas = new Set<string>();
    for (const f of malha.dados?.municipios.features ?? []) areas.add(String((f.properties as { id?: string } | null)?.id ?? f.id));
    const val = new Map<string, number>();
    for (const [id, r] of Object.entries(arq.mun)) {
      if (recorteMunicipios && nivel === 'municipios' && !recorteMunicipios.has(id)) continue;
      const v = r.t[0] || r.t[1];
      if (v > 0) val.set(id, v);
    }
    if (!val.size) return null;
    const dasAreas = [...val].filter(([id]) => areas.has(id)).map(([, v]) => v);
    const ord = (dasAreas.length >= 7 ? dasAreas : [...val.values()]).sort((x, y) => x - y);
    const q = (f: number) => ord[Math.min(ord.length - 1, Math.floor(f * ord.length))];
    const limites = [1, 2, 3, 4, 5, 6].map((k) => q(k / 7));
    const cores = new Map<string, string>();
    for (const [id, v] of val) cores.set(id, ESCALA_ELEITORES[limites.filter((l) => v >= l).length]);
    return { cores, limites, min: ord[0], max: ord[ord.length - 1] };
  }, [mapaEleitores, resultado.dados, gruposAreas, recorteMunicipios, nivel, malha.dados]);
  const coresMapa = useMemo(() => {
    let c = eleitoresMapa?.cores ?? visao?.cores ?? null;
    const corEstado = visao?.corEstado;
    // estado só com o total: no mapa por município, cinza (a cor do vencedor fica no mapa por estado)
    if (c && corEstado && !c.size) c = new Map<string, string>((malha.dados?.municipios.features ?? []).map((f) => [String(f.id), SO_TOTAL]));
    const soTotal = !porEstado && resultado.dados?.resumo ? resultado.dados.soTotal : undefined;
    if (!c || (!juntoDe.size && !semEleicao && !semEleicaoMun && !soTotal?.length)) return c;
    const n = new Map(c);
    for (const [i, z] of juntoDe) { const cor = c.get(z); if (cor) n.set(i, cor); }
    if (soTotal?.length) {
      const so = new Set(soTotal);
      const daEpoca = (id: string, uf: string) =>
        id === '3304557' && ano < 1960 ? 'df' : uf === 'ms' && ano < 1979 ? 'mt' : uf === 'to' && ano < 1988 ? 'go' : uf;
      for (const f of malha.dados?.municipios.features ?? []) if (so.has(daEpoca(String(f.id), String(f.properties?.uf ?? '')))) n.set(String(f.id), SO_TOTAL);
    }
    if (semEleicao) {
      // UF da época: o MS era do MT (até 1979), o TO de Goiás (até 1988) e a cidade do Rio, o Distrito Federal (até 1960)
      const daEpoca = (id: string, uf: string) =>
        id === '3304557' && ano < 1960 ? 'df' : uf === 'ms' && ano < 1979 ? 'mt' : uf === 'to' && ano < 1988 ? 'go' : uf;
      for (const f of malha.dados?.municipios.features ?? []) {
        const id = String(f.id);
        if (n.has(id) || juntoDe.has(id)) continue;
        const uf = porEstado ? id : daEpoca(id, String(f.properties?.uf ?? ''));
        if (semEleicao.has(uf)) n.set(id, SEM_ELEICAO);
      }
    }
    if (semEleicaoMun && nivel === 'municipios') {
      const mun = resultado.dados?.mun as Record<string, { t?: number[] }> | undefined;
      for (const id of Object.keys(semEleicaoMun)) if (!(mun?.[id]?.t?.[1])) n.set(id, SEM_ELEICAO);
    }
    return n;
  }, [visao, eleitoresMapa, juntoDe, semEleicao, semEleicaoMun, malha.dados, porEstado, ano, resultado.dados, nivel]);
  // ---- contador de vitórias (ADR 0024): em quantas unidades do mapa cada concorrente venceu, contando como o mapa pinta
  // (quem votou junto conta com o resultado da sede). A capital (do estado; no Brasil, a do país) vem à parte. Unidade sem
  // resultado deixa o mapa parcial: o painel avisa que a contagem pode mudar.
  // slide 1920 × 1080 (ADR 0067): o resultado do recorte, os dois primeiros em destaque
  const [wiki, setWiki] = useState<{ svg: string; w: number; h: number } | null>(null);
  const unidadeWiki = regiaoLocais ? 'local de votação' : 'município';
  // cidades para o mapa da Wikipédia: as do estado, da maior para a menor (eleitorado; sem ele, comparecimento; nos
  // mapas antigos, que só têm os votos válidos, os válidos ou a soma dos votos)
  const cidadesWiki = useMemo((): CandidataWiki[] => {
    // no mapa por local de votação (ADR 0141), as cidades vêm do arquivo por município do estado
    const a = regiaoLocais ? resultadoEstado.dados : resultado.dados;
    if (!wiki || !a || a.resumo) return [];
    const feats = new Map(((regiaoLocais ? malhaUf.dados : malha.dados)?.municipios.features ?? []).map((f) => [String(f.id), f]));
    return Object.entries(a.mun).filter(([id]) => /^\d{7}$/.test(id))
      .map(([id, r]) => ({ ibge: id, nome: titulo(indiceMunicipios.porIbge.get(id)?.nome ?? id), eleitorado: r.t[0] || r.t[1] || r.t[3] || (Array.isArray(r.c) ? r.c.reduce((x: number, v: number, i: number) => x + (a.municipal && r.c.length !== a.cands.length ? (i % 2 ? v : 0) : v), 0) : 0), cor: coresMapa?.get(id) ?? '#BDBDBD', contorno: feats.get(id) }))
      .sort((x, y) => y.eleitorado - x.eleitorado);
  }, [wiki, resultado.dados, resultadoEstado.dados, regiaoLocais, malhaUf.dados, malha.dados, indiceMunicipios, coresMapa]);
  // legenda do mapa da Wikipédia (ADR 0117): este turno pela visão da tela; o outro turno (se houver no estado), do arquivo
  const [legendaOutro, setLegendaOutro] = useState<LegendaTurno | null>(null);
  const doisTurnosWiki = !!wiki && cargo.turnos.includes(2) && turnoDisponivel(cargo, abr, 2, ano);
  useEffect(() => {
    setLegendaOutro(null);
    if (!wiki || !doisTurnosWiki) return;
    const outro: Turno = turno === 2 ? 1 : 2;
    let vivo = true;
    buscar<ArquivoResultado>(urlResultadoNivel(ano, cargoSlug, outro, abr, regiaoLocais ? 'locais' : 'municipios')).then((arq) => {
      if (!vivo || !arq || arq.resumo || !Object.keys(arq.mun).length) return;
      definirAnoCores(ano);
      const v = calcularVisao(arq, { abr, municipios: null, ano }, { daltonico, foco: null, focoSoVitorias: false, municipios: municipios.dados ?? undefined, totalCores: { c: arq.total.c, p: arq.total.p, pintam: arq.pintam } });
      setLegendaOutro({ turno: outro, visao: v, arquivo: `sigoli-${ano}-${cargoSlug}${outro === 2 ? '-2turno' : ''}-${abr}${regiaoLocais ? '-locais' : ''}-wikipedia.svg` });
    }).catch(() => {});
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wiki, doisTurnosWiki, ano, cargoSlug, abr, turno, daltonico]);
  const textoLegendaWiki = useMemo(() => {
    if (!wiki || !visao || !visao.vencedores) return '';
    const PREP: Record<string, string> = { ba: 'na', pb: 'na', al: 'em', go: 'em', mg: 'em', pe: 'em', ro: 'em', rr: 'em', sc: 'em', sp: 'em', se: 'em' };
    const local = `${PREP[abr] ?? 'no'} ${nomeAbrangencia(abr)}`;
    const atual: LegendaTurno = { turno, visao, arquivo: `sigoli-${ano}-${cargoSlug}${turno === 2 ? '-2turno' : ''}-${abr}${regiaoLocais ? '-locais' : ''}-wikipedia.svg` };
    return legendaWiki(legendaOutro ? [atual, legendaOutro] : [atual], { cargo: cargo.nome, local, ano, doisTurnos: cargo.turnos.includes(2), unidade: unidadeWiki });
  }, [wiki, visao, legendaOutro, abr, turno, ano, cargoSlug, cargo]); // eslint-disable-line react-hooks/exhaustive-deps
  // infobox (ADR 0141): o quadro na imagem e o código {{Info/Eleição…}}
  const infoboxWiki = useMemo(() => {
    if (!wiki || !visao || !visao.vencedores) return null;
    const { blocos, total } = blocosDaLegenda(visao);
    const locais = unidadeWiki !== 'município';
    const bs = [...blocos].sort((a, b) => b.pct - a.pct);
    return {
      titulo: `Candidato mais votado por ${unidadeWiki} (${votos(total)}):`,
      blocos: bs.map((b) => ({ ...b, faixas: b.faixas.map((f) => ({ cor: f.cor, k: f.k, n: f.n, rotulo: rotuloFaixa(f.k) })) })),
      unidades: locais ? 'Locais' : 'Municípios',
      rotuloVotos: abr === 'br' ? 'Votos no país' : cid ? 'Votos na cidade' : 'Votos no estado',
      outros: Math.max(0, 1 - bs.reduce((t, b) => t + b.pct, 0)),
      rodape: [`Principal: resultado ${locais ? `dos ${votos(total)} locais de votação` : `dos ${votos(total)} municípios`}`],
    };
  }, [wiki, visao]); // eslint-disable-line react-hooks/exhaustive-deps
  const dadosInfobox = useMemo((): DadosInfobox | null => {
    if (!wiki || !visao) return null;
    const PREP: Record<string, string> = { ba: 'na', pb: 'na', al: 'em', go: 'em', mg: 'em', pe: 'em', ro: 'em', rr: 'em', sc: 'em', sp: 'em', se: 'em' };
    const local = nomeAbrangencia(abr), prep = PREP[abr] ?? 'no';
    const tipoArt = cargo.slug === 'presidente' ? 'presidencial' : cargo.municipal ? 'municipais' : 'estaduais';
    const titulo1 = (y: number) => cargo.slug === 'presidente' ? `Eleição presidencial no Brasil em ${y}` : `Eleições ${tipoArt} ${prep} ${local} em ${y}`;
    const anos = ELEICOES.filter((e) => e.disponivel && e.ano !== ano && temCargo(e.ano, cargoSlug) && temPaginaUf(e.ano, cargoSlug, abr)).map((e) => e.ano);
    const ant = Math.max(...anos.filter((y) => y < ano)), prox = Math.min(...anos.filter((y) => y > ano));
    const DATAS: Record<number, string> = { 1945: '2 de dezembro de 1945', 1947: '19 de janeiro de 1947', 1950: '3 de outubro de 1950', 1954: '3 de outubro de 1954', 1955: '3 de outubro de 1955', 1958: '3 de outubro de 1958', 1960: '3 de outubro de 1960', 1962: '7 de outubro de 1962', 1965: '3 de outubro de 1965', 1966: '15 de novembro de 1966', 1970: '15 de novembro de 1970', 1974: '15 de novembro de 1974', 1978: '15 de novembro de 1978', 1982: '15 de novembro de 1982', 1986: '15 de novembro de 1986', 1989: '15 de novembro de 1989', 1990: '3 de outubro de 1990', 1994: '3 de outubro de 1994', 1998: '4 de outubro de 1998', 2002: '6 de outubro de 2002', 2006: '1 de outubro de 2006', 2010: '3 de outubro de 2010', 2014: '5 de outubro de 2014', 2018: '7 de outubro de 2018', 2022: '2 de outubro de 2022', 2026: '4 de outubro de 2026' };
    const ls = visao.candidatos.filter((l) => l.chave.startsWith('c') && l.votos > 0);
    const el = ls.find((l) => l.eleito);
    return {
      modelo: cargo.slug === 'presidente' ? 'Info/Eleição presidencial brasileira' : cargo.municipal ? 'Info/Eleição municipal brasileira' : 'Info/Eleição estadual brasileira',
      nome: titulo1(ano), local, preposicao: prep, cargo: cargo.nome, data: cargo.municipal ? '' : DATAS[ano] ? `${DATAS[ano]}${cargo.turnos.includes(2) && ano >= 1989 ? ` (${turno}.º turno)` : ''}` : '',
      anterior: Number.isFinite(ant) ? { nome: titulo1(ant), ano: ant } : undefined, proxima: Number.isFinite(prox) ? { nome: titulo1(prox), ano: prox } : undefined,
      cands: ls.slice(0, 8).map((l) => { const v = l.vices?.find((x) => x.tipo === 'v'); return { nome: titulo(l.nome), partido: l.partido, cor: l.faixas['50'], vice: v ? titulo(v.nome) : undefined, votos: l.votos, pct: l.pct }; }),
      titular: titulares?.length === 1 ? { nome: titulo(titulares[0].nome), partido: titulares[0].partido } : undefined,
      eleito: el ? { nome: titulo(el.nome), partido: el.partido } : undefined,
    };
  }, [wiki, visao, abr, ano, cargo, cargoSlug, turno, titulares, govEleito.dados]);
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    const a = arquivoPainel as ArquivoResultado;
    const tirado = (chave: string) => { const c = a.cands[Number(chave.slice(2))]; return !c || fora.has(c.id) || !!c.anulado; };
    const todos = visao!.candidatos.filter((l) => !tirado(l.chave) && l.votos > 0);
    // as abstenções da eleição indireta de candidato único (ADR 0151) só entram no hemiciclo, em cinza e no fim
    const ehAbst = (l: { chave: string }) => a.cands[Number(l.chave.slice(2))]?.id === '_ABSTENCOES';
    const ls = todos.filter((l) => !ehAbst(l));
    return {
      ano: String(ano),
      turno: cargo.turnos.includes(2) && ano >= 1989 ? (turno === 2 ? 'Segundo turno' : 'Primeiro turno') : cargo.turnos.includes(2) && turnoDisponivel(cargo, 'br', 2, ano) ? (turno === 2 ? 'Segundo escrutínio' : 'Primeiro escrutínio') : '',
      pais: 'br', cargo: cargoSlug, uf: abr.length === 2 && abr !== 'br' ? abr : undefined, local: nomeRecorte, tipo: cargo.slug === 'presidente' ? 'Eleições presidenciais' : `Eleições para ${cargo.nome.toLowerCase()}`,
      arquivo: `sigoli-${ano}-${cargoSlug}${turno === 2 ? '-2turno' : ''}-${cid ?? abr}`,
      // titular (ADR 0138): no Senado, só quando há uma vaga só
      totais: visao!.totais ? [...visao!.totais] : undefined, votosPorEleitor: (a as { votosPorEleitor?: number }).votosPorEleitor,
      titular: cargoSlug === 'senador'
        ? (govEleito.dados ? { nome: titulo(govEleito.dados.nome), partido: govEleito.dados.partido, rotulo: 'Governador eleito', cargo: 'governador' } : undefined)
        : titulares?.length === 1 ? { nome: titulares[0].nome, partido: titulares[0].partido } : undefined,
      // duas vagas no Senado: o gerador oferece o slide só do 1º colocado (ADR 0145)
      vagas: cargoSlug === 'senador' ? Math.max(1, ls.filter((l) => l.eleito).length) : undefined,
      // eleição indireta da ditadura (ADR 0151): o hemiciclo dos votos (abstenções inclusive) embaixo do mapa
      diagrama: soUf && ano >= 1964 && ano <= 1985 && (cargoSlug === 'presidente' || cargoSlug === 'vice-presidente') ? [...ls, ...todos.filter(ehAbst)].map((l) => ({ n: l.votos, cor: l.faixas['50'] })) : undefined,
      cands: ls.map((l) => {
        const v = l.vices?.find((x) => x.tipo === 'v');
        const sup = (l.vices ?? []).filter((x) => x.tipo === 's1' || x.tipo === 's2').sort((x, y) => x.tipo.localeCompare(y.tipo));
        return {
          nome: titulo(l.nome), nomeCompleto: (() => { const nc = (a.cands[Number(l.chave.slice(2))] as { nc?: string } | undefined)?.nc; return nc ? titulo(nc) : undefined; })(), partido: l.partido, logo: pastaLogo(l.partido), logoCol: cargo.slug === 'presidente' && l.coligacao ? normalizarChave(l.coligacao) : undefined, pct: l.pct, votos: l.votos, cor: l.faixas['50'],
          vice: v ? `Vice: ${titulo(v.nome)}${v.partido ? ` (${v.partido})` : ''}` : sup.length ? textoSuplentes(sup) : undefined,
          vitorias: vitorias ? textoVitorias(vitorias, l.chave)?.replace(/^./, (x) => x.toUpperCase()) ?? undefined : undefined,
          coligacao: l.coligacao ? titulo(l.coligacao) : undefined, composicao: l.composicao ? formatarComposicao(l.composicao, l.partido, v?.partido) : undefined,
          eleito: !mun && l.eleito, segundoTurno: !mun && l.segundoTurno,
        };
      }),
    };
  };
  const vitorias = useMemo(() => {
    const venc = visao?.vencedores;
    if (!venc || !malha.dados || (mun && !multi) || abr === 'exterior' || (resultado.dados?.resumo && !nac)) return null;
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
      if (id.endsWith('~f')) continue; // pedaço da cidade por baixo das zonas (ADR 0073): a zona já conta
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
  }, [visao?.vencedores, malha.dados, mun, multi, abr, resultado.dados, nivel, cid, porEstado, ano, recorteMunicipios, coresMapa, juntoDe, nac]);
  // ---- exportar os resultados da tela numa planilha (CSV, ADR 0026): as unidades do recorte (cidade aberta, região,
  // seleção somada) ou todas as do arquivo; uma linha por unidade e concorrente
  const exportar = useCallback(() => {
    const arq = resultado.dados;
    if (!arq || arq.resumo) return;
    const base = multi ? new Set(selecao) : cid ? unidadesDaCidade : regiaoLocais ? new Set((locaisRegiao ?? []).map((l) => l.id)) : regiaoBairros ? new Set((bairrosRegiao ?? []).map((b) => b.id)) : reg || cidadesEscolhidas ? recorteMunicipios : null;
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
  }, [resultado.dados, multi, selecao, cid, unidadesDaCidade, regiaoLocais, locaisRegiao, regiaoBairros, bairrosRegiao, cidadesEscolhidas, reg, recorteMunicipios, porEstado, nivel, indiceMunicipios, abr, ano, cargo, turno, cargoSlug, zonasPorCidade]);
  const nomeMunicipio = (id: string) => {
    const m = indiceMunicipios.porIbge.get(id);
    const f = m ? null : malha.dados?.municipios.features.find((x) => String(x.id) === id);
    return m ? titulo(m.nome) : f?.properties?.n ? titulo(String(f.properties.n)) : id;
  };

  const nomeRecorte = useMemo(() => {
    if (multi) {
      const rotulo = abr === 'exterior' ? 'lugares do exterior' : cid || regiaoNivel ? { zonas: 'zonas', bairros: 'bairros', locais: 'locais de votação' }[nivel as 'zonas' | 'bairros' | 'locais'] : nivel === 'zonas' ? 'zonas' : 'municípios';
      return `${selecao.length} ${rotulo} somados`;
    }
    if (cid) return mun ? nomeUnidade(mun) : nomeCidade(cid);
    if (regiaoNivel) return mun ? nomeUnidade(mun) : nomeRegiao ?? nomeAbrangencia(abr);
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
  }, [mun, multi, selecao, abr, cid, nivel, regiaoNivel, nomeRegiao, indiceMunicipios, bairros.dados, locais.dados, juntosCom, porEstado, nomeEstado, zonasPorCidade, nomesArquivo]);

  // linha de contexto abaixo do título
  const contexto = useMemo(() => {
    if (multi) {
      const nomes = selecao.map((id) => (abr === 'exterior' ? indiceMunicipios.porPais.get(id)?.nome ?? nomeExterior(id) : cid || regiaoNivel || nivel === 'zonas' ? nomeUnidade(id) : titulo(indiceMunicipios.porIbge.get(id)?.nome ?? id)));
      return `${nomes.slice(0, 6).join(' + ')}${nomes.length > 6 ? ` e mais ${nomes.length - 6}` : ''} · ${modoSoma ? 'toque para tirar ou pôr' : 'shift + clique para tirar ou pôr'}`;
    }
    if (exteriorRegiao && !mun) {
      const n = exteriorRegiao.paises.size;
      return `${tipoRegiao} · ${n} ${n === 1 ? 'país' : 'países'}`;
    }
    // região sem nada escolhido: tipo, municípios e locais
    if ((reg || cidadesEscolhidas) && !cid && !mun && nomeRegiao && cidadesRegiao) {
      const unidade = porEstado ? ['estado', 'estados'] : ['município', 'municípios'];
      const partes = [abr === 'br' ? tipoRegiao : `${tipoRegiao} · ${abr.toUpperCase()}`, `${cidadesRegiao.length} ${cidadesRegiao.length === 1 ? unidade[0] : unidade[1]}`];
      if (regiaoLocais && locaisRegiao) partes.push(`${locaisRegiao.length} locais de votação${bairrosFiltro ? ` de ${bairrosFiltro.size} ${bairrosFiltro.size === 1 ? 'bairro' : 'bairros'}` : ''}`);
      if (regiaoBairros && bairrosRegiao) partes.push(`${bairrosRegiao.length} bairros`);
      return partes.join(' · ');
    }
    if (!cid && !regiaoNivel) {
      if (nivel !== 'zonas' || !mun) return null;
      // zona do estado: a cidade, a zona, locais e eleitores
      const [ib, z] = mun.split('-');
      const ls = (locais.dados?.porCidade.get(ib) ?? []).filter((l) => l.zona === z);
      return [(zonasPorCidade.get(ib) ?? 1) > 1 ? `Zona ${z}` : `Zona ${z} (a cidade inteira)`, `${ls.length} locais de votação`, `${votos(ls.reduce((s, l) => s + l.eleitorado, 0))} eleitores`].join(' · ');
    }
    if (!cid && regiaoBairros) {
      // um bairro da região
      const b = mun ? bairros.dados?.porId.get(mun) : null;
      if (!b) return null;
      return [nomeCidade(b.ibge), `${b.locais} ${b.locais === 1 ? 'local' : 'locais'} de votação`, `${votos(b.eleitorado)} eleitores`].join(' · ');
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
    if (cidadeHist) {
      // eleição municipal antiga: quantas zonas ou distritos da época; a nota do painel diz o que cada área reúne
      if (mun) return null;
      const r = nivel === 'zonas' ? ['zona eleitoral', 'zonas eleitorais'] : ['área de distritos da época', 'áreas de distritos da época'];
      return `${nomeCidade(cid)} · ${qtd} ${qtd === 1 ? r[0] : r[1]} em ${ano}`;
    }
    const rotulo = { zonas: ['zona eleitoral', 'zonas eleitorais'], bairros: ['bairro', 'bairros'], locais: ['local de votação', 'locais de votação'] }[nivel as 'zonas' | 'bairros' | 'locais'];
    if (!mun) return `${nomeAbrangencia(abr)} · ${qtd} ${qtd === 1 ? rotulo[0] : rotulo[1]}${nivel === 'locais' && bairrosFiltro ? ` de ${bairrosFiltro.size} ${bairrosFiltro.size === 1 ? 'bairro' : 'bairros'}` : ''}`;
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
  }, [mun, multi, selecao, nivel, cid, abr, reg, regiaoLocais, regiaoBairros, regiaoNivel, nomeRegiao, tipoRegiao, cidadesRegiao, locaisRegiao, bairrosRegiao, bairrosFiltro, cidadesEscolhidas, unidadesDaCidade, bairros.dados, locais.dados, indiceMunicipios, modoSoma, porEstado, zonasPorCidade, cidadeHist, nomesArquivo]);

  // locais de votação da zona, do bairro ou da área do Atlas selecionada (lista no painel)
  const locaisDaUnidade = useMemo(() => {
    if ((!cid && !regiaoNivel) || !selecao.length) return null;
    if (nivel === 'locais') {
      const ids = selecao.flatMap((id) => [id, ...(gruposAreas.get(id) ?? [])]);
      if (ids.length < 2) return null;
      return ids.map((id) => locais.dados?.porId.get(id)).filter((l): l is Local => !!l).sort((a, b) => b.eleitorado - a.eleitorado);
    }
    const ls = cid ? locais.dados?.porCidade.get(cid) ?? [] : (cidadesRegiao ?? []).flatMap((c) => locais.dados?.porCidade.get(c) ?? []);
    const sel = new Set(nivel === 'zonas' ? selecao.map((id) => id.split('-')[1]) : selecao);
    const filtro = nivel === 'zonas' ? (l: Local) => sel.has(l.zona) : (l: Local) => sel.has(l.idBairro);
    return ls.filter(filtro).sort((a, b) => b.eleitorado - a.eleitorado);
  }, [cid, regiaoNivel, cidadesRegiao, selecao, nivel, locais.dados, gruposAreas]);

  const trilha = useMemo(() => {
    const itens: { rotulo: string; acao: () => void; href?: string }[] = [];
    // eleição municipal antiga de uma cidade só: não há Brasil nem estado para voltar
    if (cidadeHist) return cid && selecao.length ? [{ rotulo: nomeCidade(cid), acao: () => atualizarBusca({ mun: null, foco: null }) }] : itens;
    if (historica) return selecao.length ? [{ rotulo: nomeAbrangencia(abr), acao: () => atualizarBusca({ mun: null, foco: null }) }] : itens;
    if (abr !== 'br') itens.push({ rotulo: 'Brasil', acao: () => irPara('br'), href: `${rotaDe('br', cargoSlug, ano)}${turno === 2 ? '?t=2' : ''}` });
    if ((selecao.length || reg || cid || cidadesEscolhidas) && abr !== 'br') itens.push({ rotulo: nomeAbrangencia(abr), acao: () => atualizarBusca({ mun: null, reg: null, cids: null, bai: null, cid: null, nivel: null, foco: null }) });
    if (cid && selecao.length && cid !== cidadeUnica) itens.push({ rotulo: nomeCidade(cid), acao: () => atualizarBusca({ mun: null, foco: null }) });
    if (!cid && nomeRegiao && selecao.length) itens.push({ rotulo: nomeRegiao, acao: () => atualizarBusca({ mun: null, foco: null }) });
    return itens;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abr, selecao, reg, cid, cidadesEscolhidas, nomeRegiao, irPara, atualizarBusca, cargoSlug, turno, indiceMunicipios, cidadeHist, historica]);

  // ---- interações do mapa
  const abrirCidade = useCallback(
    // vários estados juntos: a cidade abre no estado dela
    (ibge: string) => (composta ? irPara(ufDoIbge(ibge, ano), cargoSlug, { cid: ibge })
      : atualizarBusca({ cid: ibge, nivel: null, mun: null, reg: null, bai: null, foco: null })),
    [atualizarBusca, composta, irPara, ano, cargoSlug],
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
      if (cid || abr === 'br' || abr === 'exterior' || nivel !== 'municipios') return;
      if (!comZonas && !(soCidadeHist && historica && id === historica.ibge)) return;
      // só a cidade da época abre (as outras não têm o arquivo da cidade nesse cargo)
      if (soCidadeHist && historica && id !== historica.ibge) return;
      abrirCidade(id);
    },
    [cid, abr, nivel, abrirCidade, comZonas, soCidadeHist, historica],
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
        if (id.endsWith('~f')) id = juntoDe.get(id) ?? id; // pedaço da cidade da época por baixo das zonas (ADR 0073)
        let tituloDica = nomeUnidade(id);
        // na região por locais, o nome da cidade ajuda
        if (regiaoLocais) { const l = locais.dados?.porId.get(id); if (l) tituloDica += ` · ${nomeCidade(l.ibge)}`; }
        if (regiaoBairros) { const b = bairros.dados?.porId.get(id); if (b) tituloDica += ` · ${nomeCidade(b.ibge)}`; }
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
        return { titulo: nome, linha: `${quem} · ${r[1] < 0 ? (r[1] === -1 ? 'a fonte só traz o vencedor' : `entre ${-r[1]}% e ${-r[1] + 9}% (a fonte só traz o vencedor)`) : pct(r[1] / 1000)}` };
      }
      if (semEleicaoMun?.[id] && !(arq.mun[id] as { t?: number[] } | undefined)?.t?.[1]) return { titulo: nome, linha: `Sem eleição neste ano: ${semEleicaoMun[id]}` };
      const sede = juntoDe.get(id);
      if (sede && arq.mun[sede]) return { titulo: nome, linha: `Votos junto com ${nomeMunicipio(sede)}: ${linhaVencedor(arq, [arq.mun[sede]])}` };
      const regs = abr === 'exterior' ? (indiceMunicipios.porPais.get(id)?.cidades ?? []).map((c) => arq.mun[c]).filter(Boolean) : [arq.mun[id]].filter(Boolean);
      if (!regs.length) return { titulo: nome, linha: 'Sem votos neste cargo' };
      const dica = abr !== 'br' && abr !== 'exterior' ? ' · dois cliques: zonas, bairros e locais' : '';
      return { titulo: nome, linha: linhaVencedor(arq, regs) + dica };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [resultado.dados, abr, indiceMunicipios, nivelArquivo, bairros.dados, locais.dados, regiaoLocais, regiaoBairros, juntoDe, porEstado, nomeEstado, zonasPorCidade, semEleicaoMun],
  );

  const mudarNivel = useCallback(
    // a região escolhida continua ao trocar entre Municípios e Locais
    (n: Nivel) => atualizarBusca({ nivel: n === 'municipios' ? null : n, mun: null, reg: !cid ? reg : null, bai: null, foco: null }),
    [atualizarBusca, cid, reg],
  );

  const carregando = resultado.carregando || malha.carregando || bairros.carregando || locais.carregando;
  // cidade sem bairros do IBGE: os "bairros" são os distritos/subdistritos do IBGE (ADR 0028)
  const comDistritos = !!cid && nivel === 'bairros' && !!malhaCidade.dados?.malha.municipios.features.some((f) => (f.properties as { t?: string } | null)?.t);
  const ausente = resultado.erro instanceof ArquivoAusente;
  const chaveMapa = porEstado ? 'br:estados' : cid ? `${abr}:${cid}:${nivel}:${baiParam ?? ''}` : regiaoNivel ? `${abr}:regiao:${nivel}:${chaveRegiao}:${baiParam ?? ''}` : nivel === 'zonas' ? `${abr}:zonas` : abr;
  // larguras das barras laterais (arrastáveis no computador)
  const { larguras, mudar: mudarLargura } = useLarguras();
  // atalhos da seleção (painel): várias cidades somadas → vê-las juntas por bairros ou por locais; bairros escolhidos →
  // só os locais de votação deles; filtro por bairro ligado → voltar a todos os locais
  const acoesSelecao = useMemo(() => {
    const a: { rotulo: string; detalhe?: string; acao: () => void }[] = [];
    // várias cidades somadas → separá-las do estado (só elas no mapa, somadas no painel); vale em qualquer ano, também
    // nos mapas antigos sem zonas nem locais (ex.: o ABC paulista)
    if (!cid && nivel === 'municipios' && multi && abr !== 'br' && abr !== 'exterior') {
      const cids = selecao.join(',');
      a.push({ rotulo: `Separar estas ${selecao.length} cidades do estado`, detalhe: 'o mapa só com elas, somadas no painel', acao: () => atualizarBusca({ cids, reg: null, mun: null, bai: null, foco: null, nivel: null }) });
    }
    if (cargo.municipal || abr === 'br' || abr === 'exterior' || !comZonas || !temLocais(ano, cargo.slug, abr)) return a;
    if (!cid && nivel === 'municipios' && multi) {
      const cids = selecao.join(',');
      a.push({ rotulo: `Ver estas ${selecao.length} cidades por bairros`, detalhe: 'os bairros de todas elas num mapa só', acao: () => atualizarBusca({ cids, reg: null, mun: null, bai: null, foco: null, nivel: 'bairros' }) });
      a.push({ rotulo: `Ver estas ${selecao.length} cidades por locais de votação`, detalhe: 'os locais de todas elas num mapa só', acao: () => atualizarBusca({ cids, reg: null, mun: null, bai: null, foco: null, nivel: 'locais' }) });
    }
    if (nivel === 'bairros' && (cid || regiaoBairros) && selecao.length) {
      a.push({
        rotulo: selecao.length === 1 ? 'Ver os locais de votação deste bairro' : `Ver os locais de votação destes ${selecao.length} bairros`,
        detalhe: 'mapa só com os locais deles, somados no painel',
        acao: () => atualizarBusca({ nivel: 'locais', bai: selecao.join(','), mun: null, foco: null }),
      });
    }
    if (nivel === 'locais' && bairrosFiltro) {
      a.push({ rotulo: 'Mostrar todos os locais de votação', detalhe: `agora: só os de ${bairrosFiltro.size} ${bairrosFiltro.size === 1 ? 'bairro' : 'bairros'}`, acao: () => atualizarBusca({ bai: null, mun: null }) });
    }
    return a;
  }, [cargo.municipal, abr, comZonas, ano, cid, nivel, multi, selecao, regiaoBairros, bairrosFiltro, atualizarBusca]);
  // município selecionado no estado: oferece abrir a cidade (no toque não há duplo clique óbvio)
  const cidadeSelecionada = !cid && nivel === 'municipios' && mun && abr !== 'br' && abr !== 'exterior' ? mun : null;

  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <Filtros
        ano={ano}
        hrefAno={hrefAno}
        abr={abr}
        cargo={cargo}
        regiaoSelecionada={reg}
        estadosJuntos={abrRota === 'br' && !cargo.municipal && !soUf ? {
          valor: composta ? new Set(ufsJuntos) : null,
          nivelFino: temLocais(ano, cargo.slug, abr) ? 'local de votação' : 'município',
          aoAplicar: (ids) => atualizarBusca({ ufs: ids ? ids.join(',') : null, nivel: ids && temLocais(ano, cargo.slug, abr) ? 'locais' : null, mun: null, reg: null, det: null, foco: null }),
        } : null}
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
        aoMudarRegiao={(r) => atualizarBusca({ reg: r, cids: null, bai: null, mun: null, foco: null, nivel: nivel === 'bairros' && !r ? null : nivel === 'municipios' ? null : nivel })}
        cidadesEscolhidas={cidadesEscolhidas && !cid ? { nome: nomeCidadesEscolhidas ?? `${cidadesEscolhidas.length} cidades`, qtd: cidadesRegiao?.length ?? cidadesEscolhidas.length } : null}
        aoEscolherMunicipio={(m) => {
          if (cidadeHist) return; // eleição de uma cidade só
          if (modoSoma && m.uf === abr && !cid) return aoSelecionar(m.ibge);
          if (m.uf !== abr) return irPara(m.uf, cargoSlug, cid ? { cid: m.ibge, nivel } : { mun: m.ibge });
          if (cid) return atualizarBusca({ cid: m.ibge, mun: null, reg: null });
          atualizarBusca({ mun: m.ibge, reg: null, nivel: null });
        }}
        nivel={nivel}
        cidade={cid ? nomeCidade(cid) : null}
        cidadeIbge={cid}
        aoMudarNivel={mudarNivel}
        locaisDaCidade={cidadeHist ? null : cid ? (locais.dados?.porCidade.get(cid) ?? []).filter((l) => !locaisDosBairros || locaisDosBairros.has(l.id)) : locaisRegiao}
        aoEscolherLocal={(id) => (modoSoma && nivel === 'locais' ? aoSelecionar(id) : atualizarBusca({ nivel: 'locais', mun: id, foco: null }))}
        aoEscolherExterior={(id) => aoSelecionar(id)}
        modoSoma={modoSoma}
        mapaEleitores={mapaEleitores}
        soVencedor={soVencedor}
        mapaParcial={!!visao?.parciais && !visao.parciais.comDegrade}
        aoAlternarVencedor={resultado.dados ? () => atualizarBusca({ cor: soVencedor ? null : 'vencedor' }) : undefined}
        unirBairros={unirBairros}
        contarImpugnados={contarImp}
        aoAlternarImpugnados={contarImp || temImpugnados(resultadoBruto.dados) ? () => atualizarBusca({ impugnados: contarImp ? null : '1' }) : undefined}
        aoAlternarUnir={nivel === 'bairros' && (cid || regiaoBairros) ? () => atualizarBusca({ unir: unirBairros ? null : '1' }) : undefined}
        soUrbano={soUrbano}
        urbanoCidade={!!urbanoDaCidade}
        aoAlternarUrbano={podeUrbano || urbanoDaCidade ? () => atualizarBusca({ urb: soUrbano ? null : '1' }) : undefined}
        aoAlternarEleitores={resultado.dados && !resultado.dados.resumo ? () => atualizarBusca({ cor: mapaEleitores ? null : 'eleitores', foco: null }) : undefined}
        aoAlternarSoma={abr !== 'br' ? () => setModoSoma((x) => !x) : undefined}
        aoFecharCidade={cidadeUnica ? undefined : () => atualizarBusca({ cid: null, nivel: null, mun: cid, bai: null, foco: null })}
        aoAlternarTema={alternarTema}
        aoAlternarDaltonico={alternarDaltonico}
      />
      <main className="mapa" aria-label={`Mapa de ${cargo.nome} — ${cid ? nomeCidade(cid) : nomeAbrangencia(abr)}`}>
        {/* o mapa em texto, para leitores de tela (ADR 0141): quem venceu onde */}
        {vitorias && visao ? (
          <p className="sr-only" aria-live="polite">
            {visao.candidatos.map((l) => { const t = textoVitorias(vitorias, l.chave); return t ? `${titulo(l.nome)}: ${t.replace(/^Vencedor/, 'vencedor')}.` : null; }).filter(Boolean).join(' ')}
          </p>
        ) : null}
        {malha.dados ? (
          <Mapa
            chave={chaveMapa}
            malha={malha.dados}
            // no nível Locais as áreas do Atlas cobrem a cidade inteira: sem o contorno do município por baixo
            fundo={malhaUrbana && soUrbano && podeUrbano ? malhaEstado?.municipios ?? null : regiaoNivel ? malhaRegiao.dados?.fundo ?? null : cid && (!(nivel === 'locais' && !malhaCidade.dados?.pontos.features.length) || bairrosFiltro) ? malhaCidade.dados?.fundo ?? null : null}
            fundoCinza={nivel === 'locais' && anoGeo < 2008}
            pontos={malhaLocais ? malhaLocais.dados?.pontos ?? null : null}
            cores={coresMapa}
            selecionado={abr === 'exterior' && mun ? paisDe(mun) : mun}
            selecionados={multi ? (abr === 'exterior' ? [...new Set(selecao.map(paisDe))] : comJuntos(selecao)) : mun && juntosCom.has(mun) ? comJuntos([mun]) : undefined}
            // malha da época (SVG do acervo, ADR 0099/0100) ajustada ao contorno do IBGE: o contorno de hoje não bate e
            // aparecia como uma linha por cima da cidade; fica só a malha da época
            semContornoFundo={(nivel === 'bairros' || (!!cidadeHist && cid === cidadeHist.ibge)) && !!cid}
            destaque={exteriorRegiao?.paises ?? municipiosRegiao}
            recorte={soUrbano && urbanoDaCidade ? urbanoDaCidade : null}
            soRegiaoInicial={!!cidadesEscolhidas && nivel === 'municipios' && !cid}
            mundo={abr === 'exterior'}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            ilhas={{ padrao: 'aproximar', escopo: 'br' }}
            nomeArquivo={`sigoli-${ano}-${cargoSlug}${turno === 2 ? '-2turno' : ''}-${cid ?? abr}${porEstado ? '-estados' : ''}${nivel !== 'municipios' ? `-${nivel}` : ''}${reg ? `-${reg.replace(/,/g, '-')}` : ''}`}
            descrever={descreverFeicao}
            aoExportar={resultado.dados && !resultado.dados.resumo ? exportar : undefined}
            aoWiki={abr.length === 2 && abr !== 'br' && !cid && (nivel === 'municipios' || regiaoLocais) && !porEstado && !mapaEleitores && resultado.dados && !resultado.dados.resumo && resultado.dados.tipo === 'maj' ? setWiki : undefined}
            aoSlide={visao && arquivoPainel && !arquivoPainel.resumo && arquivoPainel.tipo === 'maj' && visao.candidatos.length ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={regiaoLocais || regiaoBairros ? TRACO_FINO : undefined}
          />
        ) : null}
        {coresMapa?.size ? <TabelaMapa ids={[...coresMapa.keys()]} descrever={descreverFeicao} /> : null}
        {eleitoresMapa ? (
          <div className="legenda-eleitores" aria-label="Legenda: quantidade de eleitores">
            <span>Eleitores</span>
            {ESCALA_ELEITORES.map((c, i) => (
              <i key={c} style={{ background: c }} title={i === 0 ? `até ${votos(eleitoresMapa.limites[0])}` : i === 6 ? `${votos(eleitoresMapa.limites[5])} ou mais` : `${votos(eleitoresMapa.limites[i - 1])} a ${votos(eleitoresMapa.limites[i])}`} />
            ))}
            <small>{votos(eleitoresMapa.min)} → {votos(eleitoresMapa.max)}</small>
          </div>
        ) : null}
        {carregando ? <Carregando texto={`Carregando ${cargo.nome.toLowerCase()}, ${cid ? nomeCidade(cid) : nomeAbrangencia(abr)}…`} /> : null}
        {cidadeHist && cid ? (
          <p className="creditos-mapa">
            Malha: IBGE ({(resultado.dados as { malha?: string } | null)?.malha ?? 'distritos do Censo 2022'}) · Resultados: {(resultado.dados && (!resultado.dados.resumo || resultado.dados.municipal) && resultado.dados.fonte) || fonteDoAno(ano)}
          </p>
        ) : <p className="creditos-mapa">
          Malha: {porEstado && ano < 2002 ? 'limites estaduais da época (acervo Sigoli.TSE)' : ano < 1950 && ano !== 1945 ? `municipal de ${ano < 1872 ? 1872 : ano >= 1889 && ano <= 1930 ? malhaRV(ano) : 1940} (acervo Sigoli.TSE, municípios da época)` : 'IBGE'}{porEstado && ano < 2002 ? '' : ano < 1950 && ano !== 1945 ? '' : cid && nivel === 'bairros' ? (comDistritos ? ' (distritos e subdistritos: Censo 2022)' : malhaCidade.dados?.malha.municipios.features.some((f) => (f.properties as { x?: number } | null)?.x) ? ' (bairros: Censo 2022; o resto da cidade foi repartido pelo bairro mais próximo, inclusive os do cadastro do TSE — limites aproximados)' : ' (bairros: Censo 2022)') : ano <= 1986 && ano >= 1945 ? ' (histórica, municípios da época)' : ano >= 1988 && ano <= 1990 ? ' 1991 (histórica, municípios da época)' : ' 2025'} · Resultados: {(resultado.dados && (!resultado.dados.resumo || resultado.dados.municipal) && resultado.dados.fonte) || fonteDoAno(ano) || 'TSE'}
          {porEstado ? ' · Mapa por estado (resultado de cada estado inteiro)' : ''}
          {suplementar(ano, cargoSlug) ? ` · Eleição suplementar (${suplementar(ano, cargoSlug)!.datas})${anoGeo !== ano && nivel !== 'municipios' ? `; ${suplementar(ano, cargoSlug)!.semLocais ? `áreas das zonas de ${anoGeo}; o TSE não publica a votação por seção desta eleição (sem bairros e locais)` : `locais, bairros e zonas do cadastro de ${anoGeo}, casados pelo código do local`}` : ''}` : ''}
          {(malhaUrbana && soUrbano && podeUrbano) || (soUrbano && urbanoDaCidade) ? ' · Área urbana: setores urbanos do Censo 2022 (IBGE), via DataCross' : ''}
          {nivel === 'zonas' ? (ano <= 1990 ? (zonasDeOutroAno(ano) ? ` · Zonas: ${zonasDeOutroAno(ano)}` : '') : abr === 'sp' && (ano === 2018 || ano === 2020) ? ' · Zonas: Centro de Estudos da Metrópole (CEM-USP, CC BY 4.0)' : abr === 'sp' && ano >= 1994 && ano <= 2024 && ano !== 2022 && ano % 2 === 0 ? ' · Zonas da Grande São Paulo: Centro de Estudos da Metrópole (CEM-USP, CC BY 4.0); no resto do estado, aproximadas pelos locais de votação' : ` · Áreas das zonas aproximadas pelos locais de votação${zonasDeOutroAno(ano) ? ` (${zonasDeOutroAno(ano)})` : ''}`) : ''}
          {cid && nivel === 'bairros' && !comDistritos ? ' · Círculos: bairros do cadastro do TSE, sem área no IBGE' : ''}
          {(cid || regiaoLocais) && nivel === 'locais'
            ? [
              malhaLocais?.dados?.malha.municipios.features.length ? `Áreas dos locais: Atlas Eleitoral 2026 (@mroctoz)${ano !== 2026 ? `, casadas com os locais de ${ano}` : ''}` : '',
              malhaLocais?.dados?.pontos.features.length ? 'Círculos: locais de votação, pelo tamanho do eleitorado' : '',
            ].filter(Boolean).map((t) => ` · ${t}`).join('')
            : ''}
        </p>}
      </main>
      {wiki && cidadesWiki.length ? (
        <MapaWiki ano={ano} cargo={cargoSlug} turno={turno} uf={abr} daltonico={daltonico} estado={wiki} cidades={cidadesWiki}
          totalCores={resultadoEstado.dados && !resultadoEstado.dados.resumo ? { c: resultadoEstado.dados.total.c, p: resultadoEstado.dados.total.p, pintam: resultadoEstado.dados.pintam } : undefined}
          nomeArquivo={`sigoli-${ano}-${cargoSlug}${turno === 2 ? '-2turno' : ''}-${abr}${regiaoLocais ? '-locais' : ''}`} legenda={textoLegendaWiki} aoFechar={() => setWiki(null)}
          infobox={infoboxWiki} dadosInfobox={dadosInfobox} unidade={unidadeWiki}
          aoSlide={visao && arquivoPainel && !arquivoPainel.resumo && arquivoPainel.tipo === 'maj' && visao.candidatos.length ? (m) => { setWiki(null); setSlide({ mapa: m, dados: dadosSlide() }); } : undefined} />
      ) : null}
      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <Painel
        ano={ano}
        cargo={cargo}
        abr={abr}
        turno={turno}
        nomeRecorte={nomeRecorte}
        contexto={contexto}
        nota={mun && !multi && resultado.dados && !resultado.dados.resumo ? (resultado.dados as { notas?: Record<string, string> }).notas?.[mun] ?? null
          : !mun && !multi && cidadeHist && resultado.dados && !resultado.dados.resumo ? (resultado.dados as { aviso?: string }).aviso ?? null : null}
        nivel={nivelArquivo === 'municipios' ? 'municipios' : nivel}
        locais={locaisDaUnidade}
        aoAbrirCidade={cidadeSelecionada && (soCidadeHist ? cidadeSelecionada === historica?.ibge : comZonas) ? () => abrirCidade(cidadeSelecionada) : undefined}
        acoesSelecao={acoesSelecao}
        aoEscolherLocal={(cid || regiaoBairros) && nivel !== 'locais' ? (id) => atualizarBusca({ nivel: 'locais', mun: id }) : undefined}
        trilha={trilha}
        visao={visao}
        vitorias={vitorias}
        arquivo={arquivoPainel}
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
        fora={fora}
        aoDesmarcar={(id) => {
          const a = resultado.dados;
          const i = a && !a.resumo ? a.cands.findIndex((c) => c.id === id) : -1;
          if (i >= 0 && params.get('foco') === `c:${i}`) atualizarBusca({ foco: null });
          if (cen2 && id === cenario!.tirar) atualizarBusca({ cen: null }); else fds.alternar(id);
        }}
        aoLimparFora={() => { fds.limpar(); if (cen2) atualizarBusca({ cen: null }); }}
        titulares={turno === 1 || cargoSlug !== 'senador' ? titulares : null}
        cenario={cenario ? { rotulos: cenario.rotulos, nota: cenario.nota, atual: cen2 ? 2 : 1, aoMudar: (n) => atualizarBusca({ cen: n === 2 ? '2' : null, foco: null }) } : null}
      />
    </div>
  );
}

function linhaVencedor(arq: ArquivoResultado, regs: ArquivoResultado['mun'][string][]) {
  const prop = arq.tipo === 'prop';
  const n = prop ? arq.partidos.length : arq.cands.length;
  const soma = new Array(n).fill(0);
  let validos = 0;
  // mapa parcial (ADR 0121): a fonte só traz as porcentagens ou só o vencedor
  if (regs.length === 1 && regs[0].q) {
    const r = regs[0];
    const iv = r.c.reduce((m, v, i) => (v > r.c[m] ? i : m), 0);
    const quem = arq.cands[iv].nome === arq.cands[iv].partido ? arq.cands[iv].partido : `${titulo(arq.cands[iv].nome)} (${arq.cands[iv].partido})`;
    if (r.q === 'pct') return `${quem} · ${pct(r.c[iv] / (r.t[3] || 1))} · a fonte só traz as porcentagens`;
    return `${quem} · ${r.f ? `entre ${r.f}% e ${r.f + 9}%` : 'venceu'} · a fonte só traz o vencedor`;
  }
  for (const r of regs) {
    if (r.q) continue;
    validos += r.t[3];
    (prop ? r.p! : r.c).forEach((v, i) => (soma[i] += v));
  }
  let idx = 0;
  for (let i = 1; i < n; i++) if (soma[i] > soma[idx]) idx = i;
  if (!validos || !soma[idx]) return 'Sem votos válidos';
  const quem = prop ? arq.partidos[idx].sg : arq.cands[idx].nome === arq.cands[idx].partido ? arq.cands[idx].partido : `${titulo(arq.cands[idx].nome)} (${arq.cands[idx].partido})`;
  return `${quem} · ${pct(soma[idx] / validos)}`;
}


/** «Suplentes: Carlos Ramiro e Ari Fernandes (PT)»; partidos diferentes: «Zulaiê Cobra (PSDB) e Natanael Miranda (PFL)» (ADR 0145) */
function textoSuplentes(sup: { nome: string; partido?: string }[]) {
  const ps = [...new Set(sup.map((x) => x.partido ?? ''))];
  const nomes = ps.length === 1 ? `${sup.map((x) => titulo(x.nome)).join(' e ')}${ps[0] ? ` (${ps[0]})` : ''}` : sup.map((x) => `${titulo(x.nome)}${x.partido ? ` (${x.partido})` : ''}`).join(' e ');
  return `${sup.length > 1 ? 'Suplentes' : 'Suplente'}: ${nomes}`;
}

/** o mapa como tabela (ADR 0147): alternativa acessível, com o nome e o vencedor de cada lugar, em ordem alfabética ou
 * pelo vencedor; só monta as linhas quando aberta */
function TabelaMapa({ ids, descrever }: { ids: string[]; descrever: (id: string) => { titulo: string; linha: string } | null }) {
  const [aberta, setAberta] = useState(false);
  const [porVencedor, setPorVencedor] = useState(false);
  const linhas = useMemo(() => (aberta ? ids.map(descrever).filter((x): x is { titulo: string; linha: string } => !!x)
    .sort((a, b) => (porVencedor ? a.linha.localeCompare(b.linha, 'pt-BR') : 0) || a.titulo.localeCompare(b.titulo, 'pt-BR')) : []), [aberta, ids, descrever, porVencedor]);
  return (
    <details className="mapa-tabela" onToggle={(e) => setAberta((e.target as HTMLDetailsElement).open)}>
      <summary>Ver como tabela ({ids.length.toLocaleString('pt-BR')})</summary>
      {aberta ? (
        <table>
          <caption className="sr-only">Vencedor em cada lugar do mapa</caption>
          <thead><tr>
            <th aria-sort={porVencedor ? 'none' : 'ascending'}><button type="button" onClick={() => setPorVencedor(false)}>Lugar</button></th>
            <th aria-sort={porVencedor ? 'ascending' : 'none'}><button type="button" onClick={() => setPorVencedor(true)}>Vencedor</button></th>
          </tr></thead>
          <tbody>{linhas.map((l, i) => <tr key={i}><td>{l.titulo}</td><td>{l.linha.replace(/ · (dois cliques|clique)[^·]*$/, '')}</td></tr>)}</tbody>
        </table>
      ) : null}
    </details>
  );
}
