import { CheckCircle2, Clock3, FileUp, LoaderCircle, XCircle } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';

import type { PerfilProfissional, TipoDocumentoProfissional } from '@quero-cuidar/shared';

import { uploadPerfilMedia } from './perfil-media-api';

const documentNames: Record<TipoDocumentoProfissional, string> = {
  identificacao_frente: 'RG ou CNH - frente',
  identificacao_verso: 'RG ou CNH - verso',
  comprovante_endereco: 'Comprovante de endereco',
  registro_profissional: 'Registro do conselho profissional',
  comprovante_formacao: 'Comprovante de formacao',
  certificados_cursos: 'Cursos e certificados',
};

interface DocumentsProps {
  perfil: PerfilProfissional;
  onUploaded: (perfil: PerfilProfissional) => void;
}

export function ProfessionalDocuments({ perfil, onUploaded }: DocumentsProps) {
  const [uploading, setUploading] = useState<TipoDocumentoProfissional>();
  const [error, setError] = useState<string>();
  const hasCouncil = 'conselho' in perfil && perfil.conselho !== 'SEM_CONSELHO';
  const required: TipoDocumentoProfissional[] = [
    'identificacao_frente',
    'identificacao_verso',
    'comprovante_endereco',
    ...(hasCouncil ? (['registro_profissional'] as const) : []),
  ];
  const optional: TipoDocumentoProfissional[] = ['comprovante_formacao', 'certificados_cursos'];

  function documentState(tipo: TipoDocumentoProfissional) {
    return perfil.documentos.find((item) => item.tipo === tipo);
  }

  function documentIcon(tipo: TipoDocumentoProfissional) {
    if (uploading === tipo) {
      return <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-primary" />;
    }
    const document = documentState(tipo);
    if (document?.status === 'aprovado') {
      return <CheckCircle2 aria-hidden="true" className="size-5 text-success" />;
    }
    if (document?.status === 'rejeitado') {
      return <XCircle aria-hidden="true" className="size-5 text-danger" />;
    }
    if (document?.status === 'em_analise') {
      return <Clock3 aria-hidden="true" className="size-5 text-warning" />;
    }
    return <FileUp aria-hidden="true" className="size-5 text-primary" />;
  }

  function documentStatus(tipo: TipoDocumentoProfissional) {
    const document = documentState(tipo);
    if (document?.status === 'aprovado') return 'Aprovado';
    if (document?.status === 'em_analise') return 'Em análise';
    if (document?.status === 'rejeitado') return `Rejeitado: ${document.motivoRejeicao}`;
    return 'Enviar arquivo';
  }

  async function choose(event: ChangeEvent<HTMLInputElement>, tipo: TipoDocumentoProfissional) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Use uma imagem ou PDF de ate 10 MB.');
      return;
    }
    setUploading(tipo);
    setError(undefined);
    try {
      onUploaded(
        await uploadPerfilMedia(
          {
            tipo: 'documento',
            tipoDocumento: tipo,
            mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf',
            tamanhoBytes: file.size,
          },
          file,
        ),
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : 'Nao foi possivel enviar o documento.',
      );
    } finally {
      setUploading(undefined);
    }
  }

  return (
    <section className="grid gap-4 pt-6">
      <div>
        <h3 className="font-semibold">Documentos</h3>
        <p className="mt-1 text-sm text-text-muted">
          Envie imagem ou PDF de cada documento obrigatório.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {required.map((tipo) => {
          return (
            <label
              className="flex min-h-20 cursor-pointer items-center gap-3 rounded-md border border-border bg-bg-elevated p-4"
              key={tipo}
            >
              {documentIcon(tipo)}
              <span className="grid gap-1 text-sm">
                <strong>{documentNames[tipo]}</strong>
                <span className="text-xs font-normal text-text-muted">{documentStatus(tipo)}</span>
              </span>
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={Boolean(uploading)}
                onChange={(event) => void choose(event, tipo)}
              />
            </label>
          );
        })}
      </div>
      <div className="border-t border-border pt-4">
        <p className="mb-3 text-sm font-medium">
          Comprovantes profissionais (opcionais nesta etapa)
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {optional.map((tipo) => {
            return (
              <label
                className="flex min-h-20 cursor-pointer items-center gap-3 rounded-md border border-border bg-bg-elevated p-4"
                key={tipo}
              >
                {documentIcon(tipo)}
                <span className="grid gap-1 text-sm">
                  <strong>{documentNames[tipo]}</strong>
                  <span className="text-xs font-normal text-text-muted">
                    {documentStatus(tipo)}
                  </span>
                </span>
                <input
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  disabled={Boolean(uploading)}
                  onChange={(event) => void choose(event, tipo)}
                />
              </label>
            );
          })}
        </div>
      </div>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
