import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorEUA from '@/components/ExploradorEUA';
import { ANOS_US, DATAS_US } from '@/lib/eua';

type Params = { ano: string };
export const dynamicParams = false;

/** Uma página por ano; o estado vai na URL (?estado=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return ANOS_US.map((a) => ({ ano: String(a) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { ano } = await params;
  if (!ANOS_US.includes(Number(ano) as (typeof ANOS_US)[number])) return {};
  return {
    title: `Presidente — Estados Unidos (${DATAS_US[Number(ano)]})`,
    description: `Resultado da eleição presidencial dos Estados Unidos de ${ano} por estado${Number(ano) >= 2008 ? ', condado e distrito de votação' : ' e condado'}, com os delegados do colégio eleitoral.`,
    alternates: { canonical: `/eua/${ano}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { ano } = await params;
  const a = Number(ano);
  if (!ANOS_US.includes(a as (typeof ANOS_US)[number])) notFound();
  return (
    <Suspense>
      <ExploradorEUA key={a} ano={a} />
    </Suspense>
  );
}
