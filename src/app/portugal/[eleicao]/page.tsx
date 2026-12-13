import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorPortugal from '@/components/ExploradorPortugal';
import { ELEICOES_PT, eleicaoPT, nomeTipoPT } from '@/lib/portugal';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o círculo vai na URL (?circulo=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return ELEICOES_PT.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const e = eleicaoPT((await params).eleicao);
  if (!e) return {};
  const nome = e.tipo === 'pr' ? `Presidenciais${e.aba ? ` (${e.aba})` : ''}` : e.ano === 1975 ? 'Constituinte' : 'Legislativas';
  return {
    title: `${nome} ${e.ano} — Portugal (${e.data})`,
    description: `Resultado das eleições para ${nomeTipoPT(e)} de Portugal em ${e.data} por círculo, concelho e freguesia.`,
    alternates: { canonical: `/portugal/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const e = eleicaoPT((await params).eleicao);
  if (!e) notFound();
  return (
    <Suspense>
      <ExploradorPortugal key={e.slug} eleicao={e} />
    </Suspense>
  );
}
