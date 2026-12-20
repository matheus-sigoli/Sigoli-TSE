import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_REINOUNIDO } from '@/lib/reinounido';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_REINOUNIDO.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_REINOUNIDO.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `Eleição geral ${e.ano}${e.slug.endsWith('nocional') ? ' (nas circunscrições de 2024)' : ''} — Reino Unido (${e.data})`,
    description: `Resultado da eleição geral do Reino Unido de ${e.data} por circunscrição.`,
    alternates: { canonical: `/reinounido/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_REINOUNIDO.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="reinounido" eleicao={eleicao} />
    </Suspense>
  );
}
