import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorMexico from '@/components/ExploradorMexico';
import { ANO_MX_PADRAO } from '@/lib/mexico';

export const metadata: Metadata = {
  title: 'México — eleição presidencial por estado, município e seção eleitoral',
  description: 'Eleições presidenciais do México de 1994 a 2024 em mapas por estado, município e seção eleitoral.',
  alternates: { canonical: `/mexico/${ANO_MX_PADRAO}` },
};

export default function Mexico() {
  return (
    <Suspense>
      <ExploradorMexico ano={ANO_MX_PADRAO} />
    </Suspense>
  );
}
