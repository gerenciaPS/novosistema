import type { Material } from '@quero-cuidar/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Package, Trash2 } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { removerFotoMaterial, uploadFotoMaterial } from './materiais-api';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxSize = 5 * 1024 * 1024;

export function MaterialPhotoManager({ material }: { material: Material }) {
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState<string>();
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['materiais', material.pacienteId] });
  };
  const upload = useMutation({
    mutationFn: (file: File) => uploadFotoMaterial(material.id, file),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => removerFotoMaterial(material.id),
    onSuccess: refresh,
  });

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!allowedTypes.has(file.type)) {
      setValidationError('Escolha uma imagem JPEG, PNG ou WebP.');
      return;
    }
    if (file.size > maxSize) {
      setValidationError('A foto deve ter no máximo 5 MB.');
      return;
    }
    setValidationError(undefined);
    upload.mutate(file);
  }

  const operationError = upload.error ?? remove.error;
  const error = validationError
    ? validationError
    : operationError
      ? getApiErrorMessage(operationError, 'Não foi possível atualizar a foto.')
      : undefined;
  const pending = upload.isPending || remove.isPending;

  return (
    <div className="grid gap-2 sm:grid-cols-[6rem_1fr] sm:items-center">
      <div className="flex size-24 items-center justify-center overflow-hidden rounded-md border border-border bg-surface">
        {material.fotoUrl ? (
          <img
            alt={`Foto do material ${material.nome}`}
            className="size-full object-cover"
            src={material.fotoUrl}
          />
        ) : (
          <Package aria-hidden="true" className="size-9 text-text-muted" />
        )}
      </div>
      <div className="grid justify-items-start gap-2">
        <Button asChild disabled={pending} size="sm" variant="outline">
          <label>
            <Camera aria-hidden="true" className="size-4" />
            {upload.isPending ? 'Enviando...' : material.fotoUrl ? 'Trocar foto' : 'Adicionar foto'}
            <input
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={pending}
              type="file"
              onChange={selectPhoto}
            />
          </label>
        </Button>
        {material.fotoUrl ? (
          <Button
            disabled={pending}
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => remove.mutate()}
          >
            <Trash2 aria-hidden="true" className="size-4" />
            Remover foto
          </Button>
        ) : null}
      </div>
      {error ? (
        <p className="text-sm text-danger sm:col-span-2" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
