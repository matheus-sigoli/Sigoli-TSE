import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_URUGUAI } from '@/lib/uruguai';
import { cargoDe } from '@/lib/simples';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_URUGUAI.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_URUGUAI.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `${cargoDe(PAIS_URUGUAI, e).titulo.replace(/ \(.*$/, '')} ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — Uruguai (${e.data})`,
    description: e.cargo === 'consejo' ? `Resultado da eleição do Conselho Nacional de Governo do Uruguai de ${e.data} por departamento.` : `Resultado da eleição presidencial do Uruguai de ${e.data} por departamento e série eleitoral.`,
    alternates: { canonical: `/uruguai/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_URUGUAI.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="uruguai" eleicao={eleicao} />
    </Suspense>
  );
}
