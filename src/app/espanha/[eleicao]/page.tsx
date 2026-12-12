import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorEspanha from '@/components/ExploradorEspanha';
import { ELEICOES_ES, eleicaoES } from '@/lib/espanha';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; a comunidade ou província vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return ELEICOES_ES.filter((e) => e.disponivel).map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = eleicaoES(eleicao);
  if (!e) return {};
  return {
    title: `Congreso — Espanha (eleições gerais de ${e.data})`,
    description: `Resultado das eleições gerais da Espanha de ${e.data} para o Congreso de los Diputados, município por município e província por província, com dados do Ministerio del Interior.`,
    alternates: { canonical: `/espanha/${eleicao}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  const e = eleicaoES(eleicao);
  if (!e || !e.disponivel) notFound();
  return (
    <Suspense>
      <ExploradorEspanha key={eleicao} eleicao={eleicao} />
    </Suspense>
  );
}
