import type { Metadata } from 'next';
import Simulador from '@/components/Simulador';

export const metadata: Metadata = {
  title: 'Simulador eleitoral — monte cenários e acompanhe a apuração',
  description: 'Parta de uma eleição real para Presidente ou crie candidatos do zero, ajuste os votos por região e estado, monte coligações e acompanhe a apuração município a município no mapa.',
  alternates: { canonical: '/simulador' },
};

export default function PaginaSimulador() {
  return <Simulador />;
}
