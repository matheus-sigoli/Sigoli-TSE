import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorArgentina from '@/components/ExploradorArgentina';
import { ELEICOES_AR, eleicaoAR } from '@/lib/argentina';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; a província vai na URL (?prov=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return ELEICOES_AR.map((e) => ({ eleicao: e.slug }));
}

const CARGO = { presidente: 'Presidente', segundo: 'Presidente, 2º turno', paso: 'PASO presidenciais' } as const;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = eleicaoAR(eleicao);
  if (!e) return {};
  return {
    title: `${CARGO[e.tipo]} — Argentina (${e.data})`,
    description: `Resultado da eleição presidencial argentina de ${e.data} (${CARGO[e.tipo]}), departamento por departamento e província por província.`,
    alternates: { canonical: `/argentina/${eleicao}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!eleicaoAR(eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorArgentina key={eleicao} eleicao={eleicao} />
    </Suspense>
  );
}
