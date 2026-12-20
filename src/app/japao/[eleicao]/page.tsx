import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_JAPAO } from '@/lib/japao';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_JAPAO.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_JAPAO.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `${PAIS_JAPAO.cargos?.[e.cargo ?? '']?.titulo ?? ''} ${e.ano} — Japão (${e.data})`,
    description: `Resultado da eleição do Japão de ${e.data} por prefeitura${e.ano >= 2024 && !e.slug.startsWith('cons') ? ' e município' : ''}.`,
    alternates: { canonical: `/japao/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_JAPAO.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="japao" eleicao={eleicao} />
    </Suspense>
  );
}
