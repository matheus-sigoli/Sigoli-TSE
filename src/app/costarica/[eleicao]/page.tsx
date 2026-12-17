import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_COSTARICA } from '@/lib/costarica';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_COSTARICA.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_COSTARICA.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `Presidente ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — Costa Rica (${e.data})`,
    description: `Resultado da eleição presidencial da Costa Rica de ${e.data} por província.`,
    alternates: { canonical: `/costarica/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_COSTARICA.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="costarica" eleicao={eleicao} />
    </Suspense>
  );
}
