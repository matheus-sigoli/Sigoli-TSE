import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import Explorador from '@/components/Explorador';
import { ELEICOES, cidadesHistoricas, prefeitosDataCross, soEstados, temCargo, temPaginaUf } from '@/lib/anos';
import { CARGOS, UFS, UFS_EXTINTAS, abrangenciaValida, cargoPorSlug, ehSuplementar, nomeAbrangencia, type CargoSlug } from '@/lib/dominio';

type Params = { ano: string; abr: string; cargo: string };

export const dynamicParams = false;

/** Anos no ar (src/lib/anos.ts, ADR 0015) × cargos × abrangências (na República Velha, só as UFs com arquivo: ADR 0098). */
const ANOS = ELEICOES.filter((e) => e.disponivel).map((e) => String(e.ano));

export function generateStaticParams(): Params[] {
  const abrs = ['br', 'exterior', ...Object.keys(UFS), ...Object.keys(UFS_EXTINTAS)];
  // eleição antiga de uma cidade só (ADR 0099, 0100): o cargo municipal só na página do estado das cidades; a UF extinta
  // (Guanabara) só no ano e cargo da cidade dela
  const daCidade = (ano: string, c: (typeof CARGOS)[number], a: string) => {
    const hs = cidadesHistoricas(Number(ano), c.slug);
    // a Guanabara também nos cargos que têm o arquivo dela (a cidade do Rio separada do estado, ADR 0119)
    if (a in UFS_EXTINTAS) return hs.some((h) => h.uf === a) || existsSync(join(process.cwd(), 'public/data', ano, c.slug, '1', `${a}.json`));
    // Prefeitos antigos do DataCross (ADR 0112): também os estados e o Brasil que têm o arquivo do ano
    return !c.municipal || !hs.length || hs.some((h) => h.uf === a) || (c.slug === 'prefeito' && prefeitosDataCross(Number(ano), a));
  };
  return ANOS.flatMap((ano) => CARGOS.filter((c) => temCargo(Number(ano), c.slug)).flatMap((c) => abrs.filter((a) => abrangenciaValida(a, c) && (a === 'br' ? !ehSuplementar(c.slug) : !soEstados(Number(ano)) && temPaginaUf(Number(ano), c.slug, a)) && daCidade(ano, c, a)).map((abr) => ({ ano, abr, cargo: c.slug }))));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { ano, abr, cargo } = await params;
  const c = cargoPorSlug(cargo);
  if (!c) return {};
  const onde = nomeAbrangencia(abr);
  return {
    title: `${c.nome} — ${onde} (${ano})`,
    description: `Resultado de ${c.nome} nas Eleições ${ano} em ${onde}, município por município, com dados oficiais${Number(ano) < 1994 ? '' : ' do TSE'}.`,
    alternates: { canonical: `/${ano}/${abr}/${cargo}` },
  };
}

export default async function Pagina({ params }: { params: Promise<Params> }) {
  const { ano, abr, cargo } = await params;
  const c = cargoPorSlug(cargo);
  if (!ANOS.includes(ano) || !c || !abrangenciaValida(abr, c) || !temCargo(Number(ano), c.slug) || (ehSuplementar(c.slug) && !temPaginaUf(Number(ano), c.slug, abr))) notFound();
  return (
    <Suspense>
      <Explorador key={ano} ano={Number(ano)} abr={abr} cargo={cargo as CargoSlug} />
    </Suspense>
  );
}
