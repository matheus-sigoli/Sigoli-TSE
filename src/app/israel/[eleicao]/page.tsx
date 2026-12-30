import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_ISRAEL } from '@/lib/israel';

type Params = { eleicao: string };
export const dynamicParams = false;

/** Uma página por eleição; o departamento vai na URL (?onde=), para caber no limite de arquivos do Worker. */
export function generateStaticParams(): Params[] {
  return PAIS_ISRAEL.eleicoes.map((e) => ({ eleicao: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { eleicao } = await params;
  const e = PAIS_ISRAEL.eleicoes.find((x) => x.slug === eleicao);
  if (!e) return {};
  return {
    title: `${PAIS_ISRAEL.cargos?.[e.cargo ?? '']?.titulo ?? ''} ${e.ano} — Israel (${e.data})`,
    description: `Resultado da eleição para o Knesset de ${e.data} por distrito e autoridade local.`,
    alternates: { canonical: `/israel/${e.slug}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { eleicao } = await params;
  if (!PAIS_ISRAEL.eleicoes.some((x) => x.slug === eleicao)) notFound();
  return (
    <Suspense>
      <ExploradorSimples key={eleicao} pais="israel" eleicao={eleicao} />
    </Suspense>
  );
}
