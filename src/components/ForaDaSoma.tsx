'use client';
/** Caixa «Fora da soma» abaixo da lista de candidatos e o botão de desmarcar de cada linha (ADR 0066). */
import { textoSobre } from '@/lib/cores';

export function BotaoDesmarcar({ nome, aoDesmarcar }: { nome: string; aoDesmarcar: () => void }) {
  return (
    <button type="button" className="desmarcar" role="checkbox" aria-checked title={`Tirar ${nome} da soma`} aria-label={`Tirar ${nome} da soma`} onClick={aoDesmarcar}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

export default function ForaDaSoma({ itens, aoVoltar, aoLimpar }: { itens: { i: number; nome: string; cor: string }[]; aoVoltar: (i: number) => void; aoLimpar: () => void }) {
  if (!itens.length) return null;
  return (
    <div className="fora-soma" role="group" aria-label="Fora da soma">
      <p className="fora-soma-tit">
        <span>{itens.length === 1 ? 'Fora da soma: 1 candidato' : `Fora da soma: ${itens.length} candidatos`}</span>
        <button type="button" onClick={aoLimpar}>Marcar todos</button>
      </p>
      <p className="fora-soma-dica">Os percentuais e o mapa contam só os candidatos marcados. Clique num nome para marcar de novo.</p>
      <ul>
        {itens.map((x) => (
          <li key={x.i}>
            <button type="button" role="checkbox" aria-checked={false} onClick={() => aoVoltar(x.i)} title={`Voltar ${x.nome} para a soma`}>
              <i style={{ background: x.cor, color: textoSobre(x.cor) }} aria-hidden />{x.nome}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
