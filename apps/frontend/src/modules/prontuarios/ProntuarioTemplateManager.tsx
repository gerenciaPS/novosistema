import type { CampoAdicionalTemplateProntuario } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import {
  buscarTemplateProntuario,
  removerTemplateProntuario,
  salvarTemplateProntuario,
} from './prontuarios-api';

export function ProntuarioTemplateManager({ pacienteId }: { pacienteId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['pacientes', pacienteId, 'template-prontuario'],
    queryFn: () => buscarTemplateProntuario(pacienteId),
  });
  const [nome, setNome] = useState('');
  const [orientacoes, setOrientacoes] = useState('');
  const [atividades, setAtividades] = useState('');
  const [campos, setCampos] = useState<CampoAdicionalTemplateProntuario[]>([]);
  useEffect(() => {
    if (!query.data) return;
    setNome(query.data.nome);
    setOrientacoes(query.data.orientacoesProfissional);
    setAtividades(query.data.atividadesSugeridas.join('\n'));
    setCampos(query.data.camposAdicionais);
  }, [query.data]);
  const save = useMutation({
    mutationFn: () =>
      salvarTemplateProntuario(pacienteId, {
        nome,
        orientacoesProfissional: orientacoes,
        atividadesSugeridas: atividades
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
        camposAdicionais: campos.filter((item) => item.rotulo.trim()),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['pacientes', pacienteId, 'template-prontuario'],
      });
    },
  });
  const remove = useMutation({
    mutationFn: () => removerTemplateProntuario(pacienteId),
    onSuccess: async () => {
      setNome('');
      setOrientacoes('');
      setAtividades('');
      setCampos([]);
      await queryClient.invalidateQueries({
        queryKey: ['pacientes', pacienteId, 'template-prontuario'],
      });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section className="grid gap-4 border-t border-border pt-5">
      <div>
        <h3 className="font-semibold">Template dos proximos prontuarios</h3>
        <p className="mt-1 text-sm text-text-muted">
          Novos plantoes recebem uma copia desta configuracao; registros anteriores nao mudam.
        </p>
      </div>
      <form className="grid gap-4" onSubmit={submit}>
        <label className="grid gap-1 text-sm font-medium">
          Nome do template
          <input
            required
            className="rounded-md border border-border bg-background px-3 py-2 font-normal"
            maxLength={120}
            value={nome}
            onChange={(event) => setNome(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Orientacoes ao profissional
          <textarea
            className="min-h-24 rounded-md border border-border bg-background px-3 py-2 font-normal"
            maxLength={3000}
            value={orientacoes}
            onChange={(event) => setOrientacoes(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Atividades sugeridas (uma por linha)
          <textarea
            className="min-h-24 rounded-md border border-border bg-background px-3 py-2 font-normal"
            value={atividades}
            onChange={(event) => setAtividades(event.target.value)}
          />
        </label>
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">Campos adicionais</span>
            <Button
              disabled={campos.length >= 20}
              type="button"
              variant="outline"
              onClick={() =>
                setCampos((items) => [
                  ...items,
                  { id: crypto.randomUUID(), rotulo: '', obrigatorio: false },
                ])
              }
            >
              <Plus aria-hidden="true" className="size-4" /> Adicionar campo
            </Button>
          </div>
          {campos.map((campo, index) => (
            <div
              className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_auto_auto]"
              key={campo.id}
            >
              <label className="grid gap-1 text-sm">
                Rotulo do campo
                <input
                  className="rounded-md border border-border bg-background px-3 py-2"
                  maxLength={120}
                  value={campo.rotulo}
                  onChange={(event) =>
                    setCampos((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, rotulo: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  checked={campo.obrigatorio}
                  type="checkbox"
                  onChange={(event) =>
                    setCampos((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, obrigatorio: event.target.checked } : item,
                      ),
                    )
                  }
                />
                Obrigatorio
              </label>
              <Button
                aria-label={`Remover campo ${index + 1}`}
                type="button"
                variant="ghost"
                onClick={() =>
                  setCampos((items) => items.filter((_, itemIndex) => itemIndex !== index))
                }
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={save.isPending} type="submit">
            <Save aria-hidden="true" className="size-4" /> Salvar template
          </Button>
          {query.data ? (
            <Button
              disabled={remove.isPending}
              type="button"
              variant="danger"
              onClick={() => remove.mutate()}
            >
              Remover template
            </Button>
          ) : null}
        </div>
      </form>
      {save.error || remove.error || query.error ? (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            save.error ?? remove.error ?? query.error,
            'Nao foi possivel atualizar o template.',
          )}
        </p>
      ) : null}
    </section>
  );
}
