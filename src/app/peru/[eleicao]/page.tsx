import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_PERU } from '@/lib/peru';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_PERU.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_PERU.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `Presidente ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — Peru (${e.data})`,
    description: `Resultado da eleição presidencial do Peru de ${e.data} por departamento, província e distrito.`,
    alternates: { canonical: `/peru/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_PERU.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="peru" eleicao={eleicao} />
    </Suspense>
  );
}
