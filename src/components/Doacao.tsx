'use client';

/**
 * Doação por PIX (ADR 0022): a janela abre uma vez a cada visita (sessão do navegador) e de novo pelo botão
 * "Apoie o projeto" (evento `sigoli:pix`). QR Code e "copia e cola" gerados por scripts/pix.py, sem valor fixo.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { PIX } from '@/lib/pix';

const VISTO = 'sigoli:pix-visto';
export const abrirDoacao = () => window.dispatchEvent(new Event('sigoli:pix'));

/** botão que reabre a janela */
export function BotaoApoie({ className = 'apoie' }: { className?: string }) {
  return <button type="button" className={className} onClick={abrirDoacao}><span aria-hidden="true">♥</span> Apoie o projeto (PIX)</button>;
}

export default function Doacao() {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState<'' | 'codigo' | 'chave'>('');
  const caixa = useRef<HTMLDivElement>(null);
  const antes = useRef<HTMLElement | null>(null);

  const abrir = useCallback(() => { antes.current = document.activeElement as HTMLElement | null; setAberto(true); }, []);
  const fechar = useCallback(() => { setAberto(false); setCopiado(''); antes.current?.focus?.(); }, []);

  useEffect(() => {
    let visto = false;
    try { visto = sessionStorage.getItem(VISTO) === '1'; sessionStorage.setItem(VISTO, '1'); } catch { /* sem armazenamento: abre */ }
    if (!visto) {
      const t = setTimeout(abrir, 1200);
      window.addEventListener('sigoli:pix', abrir);
      return () => { clearTimeout(t); window.removeEventListener('sigoli:pix', abrir); };
    }
    window.addEventListener('sigoli:pix', abrir);
    return () => window.removeEventListener('sigoli:pix', abrir);
  }, [abrir]);

  useEffect(() => {
    if (!aberto) return;
    caixa.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [aberto, fechar]);

  const copiar = async (o: 'codigo' | 'chave') => {
    const texto = o === 'codigo' ? PIX.codigo : PIX.chave;
    try { await navigator.clipboard.writeText(texto); } catch {
      const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch { /* nada */ } t.remove();
    }
    setCopiado(o);
  };

  if (!aberto) return null;
  return (
    <div className="doacao-fundo" onClick={fechar}>
      <div
        className="doacao" role="dialog" aria-modal="true" aria-labelledby="doacao-titulo" tabIndex={-1} ref={caixa}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="doacao-fechar" onClick={fechar} aria-label="Fechar">×</button>
        <h2 id="doacao-titulo">Apoie o Sigoli.TSE</h2>
        <p>
          O site é feito por uma pessoa só, sem anúncios: cada mapa sai de planilhas, PDFs e sistemas dos TREs
          digitados e conferidos à mão. Se ele te ajudou, uma doação por PIX, de qualquer valor, mantém o projeto no ar e
          traz mais eleições.
        </p>
        <div className="doacao-corpo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PIX.qr} alt="QR Code do PIX para doação" width={168} height={168} />
          <div className="doacao-dados">
            <span className="doacao-rotulo">Chave PIX (celular)</span>
            <strong>{PIX.chaveExibida}</strong>
            <span className="doacao-rotulo">Recebedor</span>
            <span>{PIX.nome} · {PIX.cidade}</span>
            <button type="button" className="doacao-botao" onClick={() => copiar('codigo')}>
              {copiado === 'codigo' ? 'Copiado!' : 'Copiar PIX copia e cola'}
            </button>
            <button type="button" className="link-botao" onClick={() => copiar('chave')}>
              {copiado === 'chave' ? 'Chave copiada' : 'Copiar só a chave'}
            </button>
          </div>
        </div>
        <p className="doacao-nota">Abra o app do seu banco, escolha PIX e leia o QR Code ou cole o código. Você escolhe o valor.</p>
        <button type="button" className="doacao-depois" onClick={fechar}>Agora não</button>
      </div>
    </div>
  );
}
