import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_FRANCA } from '@/lib/franca';
import { cargoDe } from '@/lib/simples';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_FRANCA.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_FRANCA.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `${cargoDe(PAIS_FRANCA, e).titulo} ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — França (${e.data})`,
    description: e.cargo === 'legislativas' ? `Resultado das eleições legislativas da França de ${e.data} por departamento, comuna e bureau de vote.`
      : e.cargo === 'europeias' ? `Resultado das eleições europeias na França de ${e.data} por departamento, comuna e bureau de vote.`
        : `Resultado da eleição presidencial da França de ${e.data} por departamento e comuna.`,
    alternates: { canonical: `/franca/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_FRANCA.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="franca" eleicao={eleicao} />
    </Suspense>
  );
}
