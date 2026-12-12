import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorEspanha from '@/components/ExploradorEspanha';
import { COMUNIDADES_SLUG, ELEICOES_ES, PROVINCIAS, eleicaoES, nomeComunidade, provinciaPorSlug, type OndeES } from '@/lib/espanha';

type Params = { eleicao: string; onde?: string[] };
export const dynamicParams = false;

/** Eleições no ar × (Espanha, 10 comunidades de várias províncias e as 52 províncias). */
export function generateStaticParams(): Params[] {
  const ondes: string[][] = [[], ...Object.keys(COMUNIDADES_SLUG).map((s) => [s]), ...Object.values(PROVINCIAS).map((p) => [p[1]])];
  return ELEICOES_ES.filter((e) => e.disponivel).flatMap((e) => ondes.map((onde) => ({ eleicao: e.slug, onde })));
}

const lerOnde = (onde?: string[]): OndeES | null => {
  if (!onde?.length) return { tipo: 'es' };
  if (onde.length > 1) return null;
  const cc = COMUNIDADES_SLUG[onde[0]];
  if (cc) return { tipo: 'cc', cod: cc };
  const p = provinciaPorSlug(onde[0]);
  return p ? { tipo: 'prov', cod: p } : null;
};

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao, onde } = await params;
  const e = eleicaoES(eleicao);
  const o = lerOnde(onde);
  if (!e || !o) return {};
  const nome = o.tipo === 'es' ? 'Espanha' : o.tipo === 'cc' ? nomeComunidade(o.cod) : PROVINCIAS[o.cod][0];
  return {
    title: `Congreso — ${nome} (eleições gerais de ${e.data})`,
    description: `Resultado das eleições gerais da Espanha de ${e.data} para o Congreso de los Diputados em ${nome}, município por município, com dados do Ministerio del Interior.`,
    alternates: { canonical: `/espanha/${eleicao}${onde?.length ? `/${onde.join('/')}` : ''}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao, onde } = await params;
  const e = eleicaoES(eleicao);
  const o = lerOnde(onde);
  if (!e || !e.disponivel || !o) notFound();
  return (
    <Suspense>
      <ExploradorEspanha key={eleicao} eleicao={eleicao} onde={o} />
    </Suspense>
  );
}
