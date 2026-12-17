import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_COLOMBIA } from '@/lib/colombia';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_COLOMBIA.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_COLOMBIA.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `Presidente ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — Colômbia (${e.data})`,
    description: `Resultado da eleição presidencial da Colômbia de ${e.data} por departamento e município.`,
    alternates: { canonical: `/colombia/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_COLOMBIA.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="colombia" eleicao={eleicao} />
    </Suspense>
  );
}
