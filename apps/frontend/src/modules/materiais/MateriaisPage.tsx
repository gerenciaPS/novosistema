/* eslint-disable complexity, max-lines */
import type { AtualizarMaterialBody, CriarMaterialBody, Material } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Boxes, CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { formatMoney } from '@/modules/plantoes/plantao-format';
import { useAuthStore } from '@/stores/auth-store';
import {
  atualizarMaterial,
  buscarRelatorioMateriais,
  criarMaterial,
  excluirMaterial,
  listarAlertasMateriais,
  listarMateriais,
} from './materiais-api';
import { MaterialPhotoManager } from './MaterialPhotoManager';

type Categoria = Material['categoria'];
type Unidade = Material['unidade'];
interface FormState {
  nome: string;
  categoria: Categoria;
  quantidade: string;
  unidade: Unidade;
  precoUnitario: string;
  dataCompra: string;
  validade: string;
  recompraAtiva: boolean;
  recompraIntervaloDias: string;
  proximaRecompraEm: string;
  observacoes: string;
}

const CATEGORIAS: Categoria[] = [
  'fralda',
  'luva',
  'gaze',
  'medicamento',
  'sonda',
  'equipamento',
  'outro',
];
const UNIDADES: Unidade[] = [
  'unidade',
  'caixa',
  'pacote',
  'par',
  'ml',
  'litro',
  'comprimido',
  'rolo',
];
const hoje = () => new Date().toISOString().slice(0, 10);
const mesAtual = () => new Date().toISOString().slice(0, 7);
const vazio = (): FormState => ({
  nome: '',
  categoria: 'fralda',
  quantidade: '',
  unidade: 'unidade',
  precoUnitario: '',
  dataCompra: hoje(),
  validade: '',
  recompraAtiva: false,
  recompraIntervaloDias: '30',
  proximaRecompraEm: '',
  observacoes: '',
});

function paraFormulario(material: Material): FormState {
  return {
    nome: material.nome,
    categoria: material.categoria,
    quantidade: String(material.quantidade),
    unidade: material.unidade,
    precoUnitario: material.precoUnitario === null ? '' : String(material.precoUnitario),
    dataCompra: material.dataCompra,
    validade: material.validade ?? '',
    recompraAtiva: material.recompraIntervaloDias !== null,
    recompraIntervaloDias: String(material.recompraIntervaloDias ?? 30),
    proximaRecompraEm: material.proximaRecompraEm ?? '',
    observacoes: material.observacoes,
  };
}

function paraPayload(form: FormState): CriarMaterialBody {
  return {
    nome: form.nome,
    categoria: form.categoria,
    quantidade: Number(form.quantidade),
    unidade: form.unidade,
    precoUnitario: form.precoUnitario ? Number(form.precoUnitario) : undefined,
    dataCompra: form.dataCompra,
    validade: form.validade || undefined,
    recompraIntervaloDias: form.recompraAtiva ? Number(form.recompraIntervaloDias) : null,
    proximaRecompraEm: form.recompraAtiva ? form.proximaRecompraEm : null,
    observacoes: form.observacoes,
  };
}

const ALERTAS = {
  estoque_baixo: 'Estoque para menos de 7 dias',
  estoque_critico: 'Estoque critico: menos de 3 dias',
  validade_proxima: 'Validade nos proximos 30 dias',
};

export function MateriaisPage() {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [mes, setMes] = useState(mesAtual());
  const [form, setForm] = useState<FormState>(vazio);
  const [editando, setEditando] = useState<string | null>(null);
  const materiais = useQuery({
    queryKey: ['materiais', id],
    queryFn: () => listarMateriais(id!),
    enabled: Boolean(id && usuario?.tipo === 'familia'),
  });
  const alertas = useQuery({
    queryKey: ['materiais', id, 'alertas'],
    queryFn: () => listarAlertasMateriais(id!),
    enabled: Boolean(id && usuario?.tipo === 'familia'),
  });
  const relatorio = useQuery({
    queryKey: ['materiais', id, 'relatorio', mes],
    queryFn: () => buscarRelatorioMateriais(id!, mes),
    enabled: Boolean(id && usuario?.tipo === 'familia'),
  });
  const salvar = useMutation({
    mutationFn: (input: CriarMaterialBody) =>
      editando
        ? atualizarMaterial(editando, input as AtualizarMaterialBody)
        : criarMaterial(id!, input),
    onSuccess: async () => {
      setForm(vazio());
      setEditando(null);
      await queryClient.invalidateQueries({ queryKey: ['materiais', id] });
    },
  });
  const remover = useMutation({
    mutationFn: excluirMaterial,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['materiais', id] }),
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia' || !id) return <Navigate replace to="/painel" />;
  const error =
    materiais.error || alertas.error || relatorio.error || salvar.error || remover.error;

  return (
    <div className="grid gap-7">
      <header className="grid gap-3 border-b border-border pb-5">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-primary"
          to={`/pacientes/${id}`}
        >
          <ArrowLeft className="size-4" /> Voltar ao cliente assistido
        </Link>
        <div className="flex items-center gap-3">
          <Boxes className="size-7 text-primary" />
          <div>
            <p className="text-sm font-medium uppercase text-primary">Abastecimento</p>
            <h2 className="text-3xl font-semibold">Materiais</h2>
          </div>
        </div>
      </header>

      {(alertas.data?.length ?? 0) > 0 && (
        <section className="grid gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-5" /> Alertas ativos
          </h3>
          {alertas.data?.map((alerta) => (
            <p className="text-sm" key={`${alerta.materialId}-${alerta.tipo}`}>
              <strong>{alerta.materialNome}:</strong> {ALERTAS[alerta.tipo]} ·{' '}
              {alerta.quantidadeRestante} {alerta.unidade}
            </p>
          ))}
        </section>
      )}

      <section className="grid gap-4 rounded-lg border border-border p-4">
        <h3 className="text-xl font-semibold">
          {editando ? 'Editar material' : 'Cadastrar material'}
        </h3>
        <form
          className="grid gap-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            salvar.mutate(paraPayload(form));
          }}
        >
          <label className="grid gap-1 text-sm font-medium">
            Nome
            <input
              required
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.nome}
              onChange={(event) => setForm({ ...form, nome: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Categoria
            <select
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.categoria}
              onChange={(event) => setForm({ ...form, categoria: event.target.value as Categoria })}
            >
              {CATEGORIAS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Quantidade comprada
            <input
              required
              min="0.01"
              step="0.01"
              type="number"
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.quantidade}
              onChange={(event) => setForm({ ...form, quantidade: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Unidade
            <select
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.unidade}
              onChange={(event) => setForm({ ...form, unidade: event.target.value as Unidade })}
            >
              {UNIDADES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Preco unitario
            <input
              min="0"
              step="0.01"
              type="number"
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.precoUnitario}
              onChange={(event) => setForm({ ...form, precoUnitario: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Data da compra
            <input
              required
              type="date"
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.dataCompra}
              onChange={(event) => setForm({ ...form, dataCompra: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Validade
            <input
              min={form.dataCompra}
              type="date"
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={form.validade}
              onChange={(event) => setForm({ ...form, validade: event.target.value })}
            />
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-md border border-border p-3 md:col-span-2">
            <input
              checked={form.recompraAtiva}
              type="checkbox"
              onChange={(event) => setForm({ ...form, recompraAtiva: event.target.checked })}
            />
            <span>
              <span className="block font-medium">Lembrete de recompra recorrente</span>
              <span className="block text-sm font-normal text-text-muted">
                O sistema apenas lembra a família; nenhuma compra é feita automaticamente.
              </span>
            </span>
          </label>
          {form.recompraAtiva && (
            <>
              <label className="grid gap-1 text-sm font-medium">
                Repetir a cada quantos dias
                <input
                  required
                  className="min-h-11 rounded-md border border-border bg-bg px-3"
                  max="365"
                  min="1"
                  type="number"
                  value={form.recompraIntervaloDias}
                  onChange={(event) =>
                    setForm({ ...form, recompraIntervaloDias: event.target.value })
                  }
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Próxima recompra
                <input
                  required
                  className="min-h-11 rounded-md border border-border bg-bg px-3"
                  min={hoje()}
                  type="date"
                  value={form.proximaRecompraEm}
                  onChange={(event) => setForm({ ...form, proximaRecompraEm: event.target.value })}
                />
              </label>
            </>
          )}
          <label className="grid gap-1 text-sm font-medium md:col-span-2">
            Observacoes
            <textarea
              maxLength={2000}
              className="min-h-24 rounded-md border border-border bg-bg p-3"
              value={form.observacoes}
              onChange={(event) => setForm({ ...form, observacoes: event.target.value })}
            />
          </label>
          <div className="flex gap-2 md:col-span-2">
            <Button disabled={salvar.isPending} type="submit">
              <Plus className="size-4" />
              {salvar.isPending ? 'Salvando...' : 'Salvar material'}
            </Button>
            {editando && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditando(null);
                  setForm(vazio());
                }}
              >
                Cancelar
              </Button>
            )}
          </div>
        </form>
      </section>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-xl font-semibold">Inventario</h3>
          <label className="grid gap-1 text-sm font-medium">
            Mes do relatorio
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              type="month"
              value={mes}
              onChange={(event) => setMes(event.target.value)}
            />
          </label>
        </div>
        {relatorio.data && (
          <p className="rounded-md bg-surface p-3">
            <strong>Compras no mes:</strong> {formatMoney(relatorio.data.total)} ·{' '}
            {relatorio.data.porCategoria
              .map((item) => `${item.categoria}: ${formatMoney(item.total)}`)
              .join(' · ') || 'sem compras'}
          </p>
        )}
        {materiais.isLoading && <p className="text-text-muted">Carregando materiais...</p>}
        {materiais.data?.length === 0 && (
          <p className="rounded-md border border-dashed border-border p-5 text-text-muted">
            Nenhum material cadastrado.
          </p>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          {materiais.data?.map((material) => (
            <article className="grid gap-3 rounded-lg border border-border p-4" key={material.id}>
              <MaterialPhotoManager material={material} />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold">{material.nome}</h4>
                  <p className="text-sm capitalize text-text-muted">{material.categoria}</p>
                </div>
                <span className="rounded-full bg-surface px-2 py-1 text-xs">
                  {material.quantidadeRestante} / {material.quantidade} {material.unidade}
                </span>
              </div>
              <p className="text-sm">
                Consumo medio: {material.consumoMedioDiario} por dia
                {material.diasRestantes !== null
                  ? ` · estimativa de ${material.diasRestantes} dias`
                  : ''}
              </p>
              {material.validade && (
                <p className="text-sm">
                  Validade: {new Date(`${material.validade}T00:00:00`).toLocaleDateString('pt-BR')}
                </p>
              )}
              {material.recompraIntervaloDias !== null && material.proximaRecompraEm && (
                <p className="flex items-center gap-2 text-sm">
                  <CalendarClock aria-hidden="true" className="size-4 text-primary" />
                  Recompra em{' '}
                  {new Date(`${material.proximaRecompraEm}T00:00:00`).toLocaleDateString('pt-BR')} ·
                  a cada {material.recompraIntervaloDias} dias
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditando(material.id);
                    setForm(paraFormulario(material));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <Pencil className="size-4" />
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={remover.isPending}
                  onClick={() => {
                    if (window.confirm(`Excluir ${material.nome}?`)) remover.mutate(material.id);
                  }}
                >
                  <Trash2 className="size-4" />
                  Excluir
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>
      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(error, 'Nao foi possivel concluir a operacao com materiais.')}
        </p>
      )}
    </div>
  );
}
