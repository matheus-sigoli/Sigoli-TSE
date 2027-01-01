import type { Metadata } from 'next';
import CriadorDiagrama from '@/components/CriadorDiagrama';

export const metadata: Metadata = {
  title: 'Diagrama de parlamento — monte o hemiciclo e baixe em SVG ou PNG',
  description: 'Declare partidos, candidatos, vices, cadeiras ou votos e abstenções e baixe o diagrama de parlamento em SVG ou em PNG para slide; com as eleições indiretas de 1964 a 1985 como ponto de partida.',
  alternates: { canonical: '/diagrama' },
};

export default function PaginaDiagrama() {
  return <CriadorDiagrama />;
}
