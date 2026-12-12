import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorArgentina from '@/components/ExploradorArgentina';
import { ELEICOES_AR, PROVINCIAS_AR, eleicaoAR, nomeProvinciaAR, provinciaARPorSlug, type OndeAR } from '@/lib/argentina';

type Params = { eleicao: string; onde?: string[] };
export const dynamicParams = false;

/** Eleições × (Argentina e as 24 províncias). */
export function generateStaticParams(): Params[] {
  const ondes: string[][] = [[], ...Object.values(PROVINCIAS_AR).map((p) => [p[1]])];
  return ELEICOES_AR.flatMap((e) => ondes.map((onde) => ({ eleicao: e.slug, onde })));
}

const lerOnde = (onde?: string[]): OndeAR | null => {
  if (!onde?.length) return { tipo: 'ar' };
  if (onde.length > 1) return null;
  const p = provinciaARPorSlug(onde[0]);
  return p ? { tipo: 'prov', cod: p } : null;
};

const CARGO = { presidente: 'Presidente', segundo: 'Presidente, 2º turno', paso: 'PASO presidenciais' } as const;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao, onde } = await params;
  const e = eleicaoAR(eleicao);
  const o = lerOnde(onde);
  if (!e || !o) return {};
  const nome = o.tipo === 'ar' ? 'Argentina' : nomeProvinciaAR(o.cod);
  return {
    title: `${CARGO[e.tipo]} — ${nome} (Argentina, ${e.data})`,
    description: `Resultado da eleição presidencial argentina de ${e.data} (${CARGO[e.tipo]}) em ${nome}, departamento por departamento.`,
    alternates: { canonical: `/argentina/${eleicao}${onde?.length ? `/${onde.join('/')}` : ''}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao, onde } = await params;
  const e = eleicaoAR(eleicao);
  const o = lerOnde(onde);
  if (!e || !o) notFound();
  return (
    <Suspense>
      <ExploradorArgentina key={eleicao} eleicao={eleicao} onde={o} />
    </Suspense>
  );
}
