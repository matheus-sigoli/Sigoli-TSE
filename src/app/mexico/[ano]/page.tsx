import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorMexico from '@/components/ExploradorMexico';
import { ANOS_MX, DATAS_MX } from '@/lib/mexico';

type Params = { ano: string };
export const dynamicParams = false;

/** Uma página por ano; o estado vai na URL (?estado=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return ANOS_MX.map((a) => ({ ano: String(a) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { ano } = await params;
  if (!ANOS_MX.includes(Number(ano) as (typeof ANOS_MX)[number])) return {};
  return {
    title: `Presidente — México (${DATAS_MX[Number(ano)]})`,
    description: `Resultado da eleição presidencial do México de ${ano} por estado, município e seção eleitoral.`,
    alternates: { canonical: `/mexico/${ano}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { ano } = await params;
  const a = Number(ano);
  if (!ANOS_MX.includes(a as (typeof ANOS_MX)[number])) notFound();
  return (
    <Suspense>
      <ExploradorMexico key={a} ano={a} />
    </Suspense>
  );
}
