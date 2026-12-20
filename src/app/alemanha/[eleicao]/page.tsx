import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_ALEMANHA } from '@/lib/alemanha';
import { cargoDe } from '@/lib/simples';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o estado vai na URL (?onde=). */
export function generateStaticParams(): Params[] {
  return PAIS_ALEMANHA.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_ALEMANHA.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  const c = cargoDe(PAIS_ALEMANHA, e);
  return {
    title: `${c.titulo} ${e.ano} — Alemanha (${e.data})`,
    description: `Resultado de ${c.titulo} ${e.ano} na Alemanha por estado, Kreis e município.`,
    alternates: { canonical: `/alemanha/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_ALEMANHA.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="alemanha" eleicao={eleicao} />
    </Suspense>
  );
}
