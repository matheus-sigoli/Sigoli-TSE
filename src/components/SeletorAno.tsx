'use client';

/**
 * Escolha da eleição (ADR 0020): um botão só com o ano aberto; ao clicar, um painel com os anos por período da
 * história do Brasil, separados em eleições gerais (federais e estaduais) e municipais (Prefeito e Vereador). Fecha ao
 * escolher, com Esc ou clicando fora.
 */
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { anoComMunicipal, anoMunicipal } from '@/lib/anos';

export const ERAS: { nome: string; de: number; ate: number }[] = [
  { nome: 'Nova República', de: 1985, ate: 9999 },
  { nome: 'Ditadura Militar', de: 1964, ate: 1984 },
  { nome: 'República Populista', de: 1945, ate: 1963 },
  { nome: 'República Velha', de: 1889, ate: 1930 },
  { nome: 'Império', de: 0, ate: 1888 },
];

interface Props {
  ano: number;
  anos: number[];
  hrefAno: (a: number) => string;
  /** o cargo aberto é municipal (anos com eleição geral e a municipal de São Paulo: 1955, 1965, 1988) */
  municipal?: boolean;
}

export default function SeletorAno({ ano, anos, hrefAno, municipal }: Props) {
  const [aberto, setAberto] = useState(false);
  const temMunicipais = anos.some(anoComMunicipal);
  const ehMunicipal = anoMunicipal(ano) || (!!municipal && anoComMunicipal(ano));
  const [tipo, setTipo] = useState<'gerais' | 'municipais'>(ehMunicipal ? 'municipais' : 'gerais');
  useEffect(() => { setTipo(ehMunicipal ? 'municipais' : 'gerais'); }, [ehMunicipal]);
  // um ano com as duas (1955, 1965, 1988: a geral e a municipal de São Paulo) aparece nas duas listas
  const doTipo = anos.filter((a) => !temMunicipais || (tipo === 'municipais' ? anoComMunicipal(a) : !anoMunicipal(a)));
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idPainel = useId();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); botao.current?.focus(); } };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    // o ano aberto já focado, para seguir com as setas/Tab
    caixa.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', tecla); };
  }, [aberto]);
  // trocou de ano (navegou): fecha
  useEffect(() => { setAberto(false); }, [ano]);

  const era = ERAS.find((e) => ano >= e.de && ano <= e.ate);
  return (
    <div className="seletor-ano" ref={caixa}>
      <button
        ref={botao} type="button" className="seletor-ano-botao" aria-haspopup="true" aria-expanded={aberto}
        aria-controls={idPainel} onClick={() => setAberto((v) => !v)}
      >
        <strong>{ano}</strong>
        {temMunicipais && ehMunicipal ? <span>Municipais</span> : era ? <span>{era.nome}</span> : null}
        <i aria-hidden="true">▾</i>
      </button>
      {aberto ? (
        <div className="seletor-ano-painel" id={idPainel} role="dialog" aria-label="Escolher a eleição">
          {temMunicipais ? (
            <div className="segmentado" role="group" aria-label="Tipo de eleição">
              <button type="button" aria-pressed={tipo === 'gerais'} onClick={() => setTipo('gerais')}>Gerais</button>
              <button type="button" aria-pressed={tipo === 'municipais'} onClick={() => setTipo('municipais')}>Municipais</button>
            </div>
          ) : null}
          {ERAS.map((e) => {
            const lista = doTipo.filter((a) => a >= e.de && a <= e.ate);
            if (!lista.length) return null;
            return (
              <section key={e.nome}>
                <h3>{e.nome}</h3>
                <div className="seletor-ano-grade">
                  {lista.map((a) => (
                    <Link
                      key={a} href={hrefAno(a)} aria-current={a === ano ? 'page' : undefined} scroll={false} prefetch={false}
                      onClick={() => setAberto(false)}
                    >{a}</Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
