import type { SemanaGestaoEscala } from '@quero-cuidar/shared';
import { Check, Clipboard, Download, FileText, Table2, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';

import { useModalFocus } from '@/components/ui/use-modal-focus';
import {
  baixarTexto,
  copiarTexto,
  exportarEscalaPdf,
  gerarMensagensEscala,
} from './gestao-escala-export';

export function GestaoEscalaExportDialog({
  close,
  semana,
  selectedRowIds,
  visao,
}: {
  close: () => void;
  semana: SemanaGestaoEscala;
  selectedRowIds: string[];
  visao: 'profissional' | 'pagador';
}) {
  const dialogRef = useModalFocus(close);
  const [formato, setFormato] = useState<'pdf' | 'texto'>('pdf');
  const [copiado, setCopiado] = useState<string>();
  const [gerando, setGerando] = useState(false);
  const mensagens = gerarMensagensEscala(semana, visao, selectedRowIds);

  async function gerarPdf() {
    setGerando(true);
    try {
      await exportarEscalaPdf(semana, visao, selectedRowIds);
    } finally {
      setGerando(false);
    }
  }

  return createPortal(
    <div
      aria-labelledby="exportar-escala-titulo"
      aria-modal="true"
      className="scale-approved-modal-backdrop"
      role="dialog"
    >
      <section
        className="scale-approved-modal grid max-h-[90dvh] gap-4 overflow-y-auto"
        ref={dialogRef}
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold" id="exportar-escala-titulo">
              Exportar escala
            </h2>
            <p className="mt-1 text-xs text-[var(--scale-ink-soft)]">
              A exportação respeita a visão e os filtros selecionados na grade.
            </p>
          </div>
          <button aria-label="Fechar exportação" type="button" onClick={close}>
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Formato da exportação">
          <button
            aria-pressed={formato === 'pdf'}
            className="rounded-lg border border-[var(--scale-border)] p-3 text-left text-sm data-[active=true]:border-[var(--scale-teal)] data-[active=true]:bg-[var(--scale-teal-soft)]"
            data-active={formato === 'pdf'}
            type="button"
            onClick={() => setFormato('pdf')}
          >
            <Table2 aria-hidden="true" className="mb-2 size-5" />
            <strong>PDF (tabela)</strong>
          </button>
          <button
            aria-pressed={formato === 'texto'}
            className="rounded-lg border border-[var(--scale-border)] p-3 text-left text-sm data-[active=true]:border-[var(--scale-teal)] data-[active=true]:bg-[var(--scale-teal-soft)]"
            data-active={formato === 'texto'}
            type="button"
            onClick={() => setFormato('texto')}
          >
            <FileText aria-hidden="true" className="mb-2 size-5" />
            <strong>Texto por cuidador</strong>
          </button>
        </div>

        {formato === 'pdf' ? (
          <section className="grid gap-3">
            <p className="text-sm leading-6 text-[var(--scale-ink-soft)]">
              Gera a grade semanal com as mesmas linhas filtradas e os sete dias exibidos na tela.
            </p>
            <button
              className="min-h-10 rounded-lg bg-[var(--scale-teal)] px-4 text-sm font-semibold text-white disabled:opacity-50"
              disabled={gerando}
              type="button"
              onClick={() => void gerarPdf()}
            >
              <Download aria-hidden="true" className="mr-2 inline size-4" />
              {gerando ? 'Gerando PDF...' : 'Baixar PDF'}
            </button>
          </section>
        ) : (
          <section className="grid gap-3">
            {mensagens.length === 0 && (
              <p className="rounded-lg border border-dashed border-[var(--scale-border)] p-3 text-sm text-[var(--scale-ink-soft)]">
                Nenhum plantão com cuidador foi encontrado no filtro atual.
              </p>
            )}
            {mensagens.map((mensagem) => (
              <article
                className="rounded-lg border border-[var(--scale-border)] p-3"
                key={mensagem.profissionalId}
              >
                <h3 className="text-sm font-bold">{mensagem.profissionalNome}</h3>
                <p className="my-3 whitespace-pre-wrap text-sm leading-6">{mensagem.texto}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="rounded-lg bg-[var(--scale-teal)] px-3 py-2 text-xs font-semibold text-white"
                    type="button"
                    onClick={() =>
                      void copiarTexto(mensagem.texto).then(() =>
                        setCopiado(mensagem.profissionalId),
                      )
                    }
                  >
                    {copiado === mensagem.profissionalId ? (
                      <Check aria-hidden="true" className="mr-1 inline size-3.5" />
                    ) : (
                      <Clipboard aria-hidden="true" className="mr-1 inline size-3.5" />
                    )}
                    {copiado === mensagem.profissionalId ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    className="rounded-lg border border-[var(--scale-border)] px-3 py-2 text-xs font-semibold"
                    type="button"
                    onClick={() => baixarTexto(mensagem, semana.inicio)}
                  >
                    <Download aria-hidden="true" className="mr-1 inline size-3.5" />
                    Baixar .txt
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </section>
    </div>,
    document.body,
  );
}
