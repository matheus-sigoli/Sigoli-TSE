import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import Explorador from '@/components/Explorador';
import { temCargo, temPaginaUf } from '@/lib/anos';
import { ANOS, comPreposicao, paginasEleicoes, resumoDaPagina, type Params } from '@/lib/paginas';
import { abrangenciaValida, cargoPorSlug, ehSuplementar, nomeAbrangencia, type CargoSlug } from '@/lib/dominio';


export const dynamicParams = false;

export function generateStaticParams(): Params[] { return paginasEleicoes(); }

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { ano, abr, cargo } = await params;
  const c = cargoPorSlug(cargo);
  if (!c) return {};
  const onde = nomeAbrangencia(abr);
  return {
    title: `${c.nome} — ${onde} (${ano})`,
    description: (() => { const r = resumoDaPagina(ano, cargo, abr); return `Resultado de ${c.nome} nas Eleições ${ano} ${comPreposicao(abr, onde)}, ${r.detalhe}. Fonte: ${r.fonte}.`; })(),
    openGraph: { title: `${c.nome} — ${onde} (${ano}) · Sigoli.TSE`, url: `/${ano}/${abr}/${cargo}` },
    alternates: { canonical: `/${ano}/${abr}/${cargo}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { ano, abr, cargo } = await params;
  const c = cargoPorSlug(cargo);
  if (!ANOS.includes(ano) || !c || !abrangenciaValida(abr, c) || !temCargo(Number(ano), c.slug) || (ehSuplementar(c.slug) && !temPaginaUf(Number(ano), c.slug, abr))) notFound();
  return (
    <Suspense>
      <Explorador key={ano} ano={Number(ano)} abr={abr} cargo={cargo as CargoSlug} />
    </Suspense>
  );
}
