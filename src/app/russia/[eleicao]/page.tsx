import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_RUSSIA } from '@/lib/russia';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_RUSSIA.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_RUSSIA.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `${e.cargo === 'duma' ? 'Duma' : e.cargo === 'governador' ? 'Governadores' : 'Presidente'} ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — Rússia (${e.data})`,
    description: `Resultado da eleição de ${e.data} na Rússia por região, distrito municipal e seção eleitoral.`,
    alternates: { canonical: `/russia/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_RUSSIA.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="russia" eleicao={eleicao} />
    </Suspense>
  );
}
