import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_BOLIVIA } from '@/lib/bolivia';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_BOLIVIA.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_BOLIVIA.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `Presidente ${e.ano}${e.turno === 2 ? ' (2º turno)' : ''} — Bolívia (${e.data})`,
    description: `Resultado da eleição presidencial da Bolívia de ${e.data} por departamento.`,
    alternates: { canonical: `/bolivia/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_BOLIVIA.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="bolivia" eleicao={eleicao} />
    </Suspense>
  );
}
