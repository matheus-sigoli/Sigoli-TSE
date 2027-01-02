/**
 * «Buscar foto» do gerador de slide (ADR 0153): só quando a pessoa clica, o navegador dela procura o candidato na
 * Wikipédia (imagem principal do artigo) e nos dados abertos da Câmara dos Deputados (foto oficial de deputado federal,
 * legislaturas de 1987 em diante). O Google Imagens não tem API aberta: vira um link para a busca, em outra aba.
 */
export interface FotoAchada { fonte: 'Wikipédia' | 'Câmara dos Deputados'; titulo: string; url: string; pagina: string }

const WIKI = 'https://pt.wikipedia.org/w/api.php';
const CAMARA = 'https://dadosabertos.camara.leg.br/api/v2/deputados';

async function daWikipedia(nome: string): Promise<FotoAchada[]> {
  const q = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: `${nome} político`, gsrlimit: '4',
    prop: 'pageimages|info', piprop: 'original', inprop: 'url',
  });
  const r = await fetch(`${WIKI}?${q}`);
  if (!r.ok) return [];
  const j = (await r.json()) as { query?: { pages?: Record<string, { index: number; title: string; fullurl: string; original?: { source: string } }> } };
  return Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index)
    .filter((p) => p.original && !/\.svg$/i.test(p.original.source))
    .map((p) => ({ fonte: 'Wikipédia' as const, titulo: p.title, url: p.original!.source, pagina: p.fullurl }));
}

async function daCamara(nome: string): Promise<FotoAchada[]> {
  const q = new URLSearchParams({ nome, ordem: 'ASC', ordenarPor: 'nome', itens: '5' });
  for (let l = 57; l >= 48; l--) q.append('idLegislatura', String(l)); // 48ª = 1987
  const r = await fetch(`${CAMARA}?${q}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) return [];
  const j = (await r.json()) as { dados?: { id: number; nome: string; siglaPartido: string; siglaUf: string; urlFoto: string }[] };
  const vistos = new Set<number>();
  return (j.dados ?? []).filter((d) => !vistos.has(d.id) && vistos.add(d.id)).map((d) => ({
    fonte: 'Câmara dos Deputados' as const, titulo: `${d.nome} (${d.siglaPartido}-${d.siglaUf})`, url: d.urlFoto,
    pagina: `https://www.camara.leg.br/deputados/${d.id}`,
  }));
}

/** procura nas duas fontes; uma que falhe (rede, CORS) não impede a outra */
export async function buscarFotos(nome: string): Promise<FotoAchada[]> {
  const [w, c] = await Promise.all([daWikipedia(nome).catch(() => []), daCamara(nome).catch(() => [])]);
  return [...w, ...c];
}

/** baixa a imagem como blob (assim o canvas do slide não fica «sujo» e o PNG pode ser baixado) */
export async function baixarFoto(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { mode: 'cors' });
    return r.ok ? URL.createObjectURL(await r.blob()) : null;
  } catch { return null; }
}

export const buscaGoogle = (nome: string) => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${nome} político`)}`;
