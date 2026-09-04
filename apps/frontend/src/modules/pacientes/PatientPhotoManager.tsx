import type { Paciente } from '@quero-cuidar/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Trash2, UserRound } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { removerFotoPaciente, uploadFotoPaciente } from './paciente-api';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxSize = 5 * 1024 * 1024;

export function PatientPhotoManager({ paciente }: { paciente: Paciente }) {
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState<string>();
  const updateCache = async (updated: Paciente) => {
    queryClient.setQueryData(['paciente', paciente.id], updated);
    await queryClient.invalidateQueries({ queryKey: ['pacientes'] });
  };
  const upload = useMutation({
    mutationFn: (file: File) => uploadFotoPaciente(paciente.id, file),
    onSuccess: updateCache,
  });
  const remove = useMutation({
    mutationFn: () => removerFotoPaciente(paciente.id),
    onSuccess: updateCache,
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

  const error = validationError
    ? validationError
    : upload.error || remove.error
      ? getApiErrorMessage(upload.error || remove.error, 'Não foi possível atualizar a foto.')
      : undefined;
  const pending = upload.isPending || remove.isPending;

  return (
    <section className="grid justify-items-start gap-3" aria-label="Foto do cliente assistido">
      <div className="flex size-28 items-center justify-center overflow-hidden rounded-full border border-border bg-surface">
        {paciente.fotoUrl ? (
          <img
            alt={`Foto de ${paciente.nomeCompleto}`}
            className="size-full object-cover"
            src={paciente.fotoUrl}
          />
        ) : (
          <UserRound aria-hidden="true" className="size-12 text-text-muted" />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild disabled={pending} size="sm" variant="outline">
          <label>
            <Camera aria-hidden="true" className="size-4" />
            {upload.isPending ? 'Enviando...' : paciente.fotoUrl ? 'Trocar foto' : 'Adicionar foto'}
            <input
              className="sr-only"
              disabled={pending}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={selectPhoto}
            />
          </label>
        </Button>
        {paciente.fotoUrl && (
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
        )}
      </div>
      <p className="text-xs text-text-muted">JPEG, PNG ou WebP, até 5 MB. Acesso privado.</p>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
