import type { AnexoProntuario, CategoriaAnexoProntuario } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import {
  listarAnexosProntuario,
  removerAnexoProntuario,
  uploadAnexoProntuario,
} from './prontuarios-api';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const maxSize = 5 * 1024 * 1024;
const categoryNames: Record<CategoriaAnexoProntuario, string> = {
  foto_clinica: 'Foto clínica',
  grafico_sinais: 'Gráfico de sinais',
  documento: 'Documento',
};

function fileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function AttachmentItem({
  anexo,
  somenteLeitura,
  removing,
  onRemove,
}: {
  anexo: AnexoProntuario;
  somenteLeitura: boolean;
  removing: boolean;
  onRemove: (id: string) => void;
}) {
  const isImage = anexo.mimeType.startsWith('image/');
  return (
    <li className="grid gap-3 rounded-md border border-border p-3">
      {isImage ? (
        <img
          alt={`Anexo clínico: ${anexo.nomeOriginal}`}
          className="h-36 w-full rounded-md bg-surface object-cover"
          src={anexo.urlAssinada}
        />
      ) : (
        <div className="flex h-36 items-center justify-center rounded-md bg-surface">
          <FileText aria-hidden="true" className="size-10 text-primary" />
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium" title={anexo.nomeOriginal}>
          {anexo.nomeOriginal}
        </p>
        <p className="text-xs text-text-muted">
          {categoryNames[anexo.categoria]} · {fileSize(anexo.tamanhoBytes)}
        </p>
        {anexo.descricao ? <p className="mt-1 text-sm">{anexo.descricao}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <a href={anexo.urlAssinada} rel="noreferrer" target="_blank">
            {isImage ? (
              <ImageIcon aria-hidden="true" className="size-4" />
            ) : (
              <FileText aria-hidden="true" className="size-4" />
            )}
            Abrir arquivo
          </a>
        </Button>
        {!somenteLeitura ? (
          <Button
            aria-label={`Remover anexo ${anexo.nomeOriginal}`}
            disabled={removing}
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => onRemove(anexo.id)}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function AttachmentList({
  anexos,
  somenteLeitura,
  removing,
  onRemove,
}: {
  anexos: AnexoProntuario[];
  somenteLeitura: boolean;
  removing: boolean;
  onRemove: (id: string) => void;
}) {
  if (anexos.length === 0) return null;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {anexos.map((anexo) => (
        <AttachmentItem
          anexo={anexo}
          key={anexo.id}
          removing={removing}
          somenteLeitura={somenteLeitura}
          onRemove={onRemove}
        />
      ))}
    </ul>
  );
}

function AttachmentUploadControls({
  visible,
  limitReached,
  categoria,
  descricao,
  pending,
  onCategoriaChange,
  onDescricaoChange,
  onFileChange,
}: {
  visible: boolean;
  limitReached: boolean;
  categoria: CategoriaAnexoProntuario;
  descricao: string;
  pending: boolean;
  onCategoriaChange: (value: CategoriaAnexoProntuario) => void;
  onDescricaoChange: (value: string) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  if (!visible) return null;
  if (limitReached) return <p className="text-sm text-warning">Limite de 10 anexos atingido.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
      <label className="grid gap-1 text-sm">
        Categoria
        <select
          className="min-h-11 rounded-md border border-border bg-bg px-3"
          value={categoria}
          onChange={(event) => onCategoriaChange(event.target.value as CategoriaAnexoProntuario)}
        >
          {Object.entries(categoryNames).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        Descrição
        <input
          className="min-h-11 rounded-md border border-border bg-bg px-3"
          maxLength={500}
          placeholder="Contexto clínico do arquivo (opcional)"
          value={descricao}
          onChange={(event) => onDescricaoChange(event.target.value)}
        />
      </label>
      <Button asChild disabled={pending} variant="outline">
        <label>
          <Upload aria-hidden="true" className="size-4" />
          {pending ? 'Enviando...' : 'Adicionar arquivo'}
          <input
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            disabled={pending}
            type="file"
            onChange={onFileChange}
          />
        </label>
      </Button>
    </div>
  );
}

function AttachmentLoadingState({ loading, empty }: { loading: boolean; empty: boolean }) {
  if (loading) return <p className="text-sm text-text-muted">Carregando anexos...</p>;
  if (empty) return <p className="text-sm text-text-muted">Nenhum anexo registrado.</p>;
  return null;
}

export function ProntuarioAttachmentsPanel({
  prontuarioId,
  somenteLeitura,
}: {
  prontuarioId: string;
  somenteLeitura: boolean;
}) {
  const queryClient = useQueryClient();
  const [categoria, setCategoria] = useState<CategoriaAnexoProntuario>('foto_clinica');
  const [descricao, setDescricao] = useState('');
  const [validationError, setValidationError] = useState<string>();
  const queryKey = ['prontuario', prontuarioId, 'anexos'];
  const query = useQuery({ queryKey, queryFn: () => listarAnexosProntuario(prontuarioId) });
  const upload = useMutation({
    mutationFn: (file: File) => uploadAnexoProntuario(prontuarioId, file, categoria, descricao),
    onSuccess: async () => {
      setDescricao('');
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (anexoId: string) => removerAnexoProntuario(prontuarioId, anexoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!allowedTypes.has(file.type)) {
      setValidationError('Escolha uma imagem JPEG, PNG, WebP ou um PDF.');
      return;
    }
    if (file.size > maxSize) {
      setValidationError('O anexo deve ter no máximo 5 MB.');
      return;
    }
    setValidationError(undefined);
    upload.mutate(file);
  }

  const operationError = query.error ?? upload.error ?? remove.error;
  let error = validationError;
  if (!error && operationError) {
    error = getApiErrorMessage(operationError, 'Não foi possível atualizar os anexos.');
  }
  const anexos = query.data ?? [];

  return (
    <section
      className="grid gap-4 rounded-lg border border-border p-4"
      aria-labelledby="anexos-title"
    >
      <div>
        <h3 className="flex items-center gap-2 font-semibold" id="anexos-title">
          <Paperclip aria-hidden="true" className="size-5 text-primary" />
          Anexos clínicos
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          Fotos, gráficos e documentos ficam privados e vinculados a este prontuário.
        </p>
      </div>
      <AttachmentUploadControls
        categoria={categoria}
        descricao={descricao}
        limitReached={anexos.length >= 10}
        pending={upload.isPending}
        visible={!somenteLeitura}
        onCategoriaChange={setCategoria}
        onDescricaoChange={setDescricao}
        onFileChange={selectFile}
      />
      <AttachmentLoadingState empty={anexos.length === 0} loading={query.isLoading} />
      <AttachmentList
        anexos={anexos}
        removing={remove.isPending}
        somenteLeitura={somenteLeitura}
        onRemove={(id) => remove.mutate(id)}
      />
      <p className="text-xs text-text-muted">JPEG, PNG, WebP ou PDF, até 5 MB. Acesso privado.</p>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
