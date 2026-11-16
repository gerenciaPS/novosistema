/* eslint-disable max-lines, complexity */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClienteAssistidoEmpresaInputSchema,
  FamiliaEmpresaInputSchema,
  type ClienteAssistidoEmpresa,
  type ClienteAssistidoEmpresaInput,
  type FamiliaEmpresa,
  type FamiliaEmpresaInput,
} from '@quero-cuidar/shared';
import { ClipboardCheck, HeartHandshake, Pencil, Plus, Search, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { listarProfissionaisEmpresa } from '@/modules/admissoes/admissoes-api';
import {
  listarClientesEmpresa,
  listarFamiliasEmpresa,
  salvarClienteEmpresa,
  salvarFamiliaEmpresa,
} from './cadastros-empresa-api';

type Aba = 'familias' | 'clientes' | 'profissionais';

const familiaInicial: FamiliaEmpresaInput = {
  nomeResponsavel: '',
  cpf: '',
  telefone: '',
  email: '',
  parentesco: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  observacoes: '',
  ativo: true,
};
const clienteInicial: ClienteAssistidoEmpresaInput = {
  familiaEmpresaId: '',
  nomeCompleto: '',
  cpf: '',
  dataNascimento: '',
  sexo: 'nao_informado',
  telefone: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  necessidadesCuidado: '',
  observacoes: '',
  ativo: true,
};

const inputClass = 'min-h-10 w-full rounded-lg border border-border bg-bg-elevated px-3 text-sm';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-text-muted">
      <span>{label}</span>
      {children}
    </label>
  );
}

function formatCpf(value: string) {
  if (!value) return 'Não informado';
  return value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function FamiliaForm({
  value,
  editingId,
  onChange,
  onCancel,
}: {
  value: FamiliaEmpresaInput;
  editingId: string | null;
  onChange: (value: FamiliaEmpresaInput) => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const mutation = useMutation({
    mutationFn: (input: FamiliaEmpresaInput) => salvarFamiliaEmpresa(input, editingId ?? undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['cadastros-empresa', 'familias'] });
      onCancel();
    },
  });
  function set<K extends keyof FamiliaEmpresaInput>(key: K, next: FamiliaEmpresaInput[K]) {
    onChange({ ...value, [key]: next });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = FamiliaEmpresaInputSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revise os dados informados.');
      return;
    }
    setError('');
    mutation.mutate(parsed.data);
  }
  return (
    <form className="rounded-xl border border-border bg-bg-elevated p-5" onSubmit={submit}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-primary">
            {editingId ? 'Editar família' : 'Nova família ou responsável'}
          </h3>
          <p className="text-xs text-text-muted">O cadastro pode existir sem conta de acesso.</p>
        </div>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Fechar
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Nome do responsável *">
          <input
            className={inputClass}
            value={value.nomeResponsavel}
            onChange={(e) => set('nomeResponsavel', e.target.value)}
          />
        </Field>
        <Field label="CPF">
          <input
            className={inputClass}
            inputMode="numeric"
            value={value.cpf}
            onChange={(e) => set('cpf', e.target.value)}
          />
        </Field>
        <Field label="Telefone *">
          <input
            className={inputClass}
            inputMode="tel"
            value={value.telefone}
            onChange={(e) => set('telefone', e.target.value)}
          />
        </Field>
        <Field label="Email">
          <input
            className={inputClass}
            type="email"
            value={value.email}
            onChange={(e) => set('email', e.target.value)}
          />
        </Field>
        <Field label="Parentesco/vínculo">
          <input
            className={inputClass}
            value={value.parentesco}
            onChange={(e) => set('parentesco', e.target.value)}
          />
        </Field>
        <Field label="CEP">
          <input
            className={inputClass}
            inputMode="numeric"
            value={value.cep}
            onChange={(e) => set('cep', e.target.value)}
          />
        </Field>
        <Field label="Logradouro">
          <input
            className={inputClass}
            value={value.logradouro}
            onChange={(e) => set('logradouro', e.target.value)}
          />
        </Field>
        <Field label="Número">
          <input
            className={inputClass}
            value={value.numero}
            onChange={(e) => set('numero', e.target.value)}
          />
        </Field>
        <Field label="Complemento">
          <input
            className={inputClass}
            value={value.complemento}
            onChange={(e) => set('complemento', e.target.value)}
          />
        </Field>
        <Field label="Bairro">
          <input
            className={inputClass}
            value={value.bairro}
            onChange={(e) => set('bairro', e.target.value)}
          />
        </Field>
        <Field label="Cidade">
          <input
            className={inputClass}
            value={value.cidade}
            onChange={(e) => set('cidade', e.target.value)}
          />
        </Field>
        <Field label="UF">
          <input
            className={inputClass}
            maxLength={2}
            value={value.uf}
            onChange={(e) => set('uf', e.target.value.toUpperCase())}
          />
        </Field>
        <label className="grid gap-1 text-xs font-semibold text-text-muted md:col-span-3">
          <span>Observações</span>
          <textarea
            className={`${inputClass} min-h-20 py-2`}
            value={value.observacoes}
            onChange={(e) => set('observacoes', e.target.value)}
          />
        </label>
      </div>
      {(error || mutation.isError) && (
        <p className="mt-3 text-sm text-danger">{error || 'Não foi possível salvar a família.'}</p>
      )}
      <Button className="mt-4" disabled={mutation.isPending} type="submit">
        {mutation.isPending ? 'Salvando…' : 'Salvar família'}
      </Button>
    </form>
  );
}

function ClienteForm({
  value,
  editingId,
  familias,
  onChange,
  onCancel,
}: {
  value: ClienteAssistidoEmpresaInput;
  editingId: string | null;
  familias: FamiliaEmpresa[];
  onChange: (value: ClienteAssistidoEmpresaInput) => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const mutation = useMutation({
    mutationFn: (input: ClienteAssistidoEmpresaInput) =>
      salvarClienteEmpresa(input, editingId ?? undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['cadastros-empresa', 'clientes'] });
      onCancel();
    },
  });
  function set<K extends keyof ClienteAssistidoEmpresaInput>(
    key: K,
    next: ClienteAssistidoEmpresaInput[K],
  ) {
    onChange({ ...value, [key]: next });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = ClienteAssistidoEmpresaInputSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revise os dados informados.');
      return;
    }
    setError('');
    mutation.mutate(parsed.data);
  }
  return (
    <form className="rounded-xl border border-border bg-bg-elevated p-5" onSubmit={submit}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-primary">
            {editingId ? 'Editar cliente assistido' : 'Novo cliente assistido'}
          </h3>
          <p className="text-xs text-text-muted">
            Todo cliente fica ligado ao seu responsável familiar.
          </p>
        </div>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Fechar
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Família/responsável *">
          <select
            className={inputClass}
            value={value.familiaEmpresaId}
            onChange={(e) => set('familiaEmpresaId', e.target.value)}
          >
            <option value="">Selecione</option>
            {familias.map((family) => (
              <option key={family.id} value={family.id}>
                {family.nomeResponsavel}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nome completo *">
          <input
            className={inputClass}
            value={value.nomeCompleto}
            onChange={(e) => set('nomeCompleto', e.target.value)}
          />
        </Field>
        <Field label="CPF">
          <input
            className={inputClass}
            inputMode="numeric"
            value={value.cpf}
            onChange={(e) => set('cpf', e.target.value)}
          />
        </Field>
        <Field label="Data de nascimento">
          <input
            className={inputClass}
            type="date"
            value={value.dataNascimento}
            onChange={(e) => set('dataNascimento', e.target.value)}
          />
        </Field>
        <Field label="Sexo">
          <select
            className={inputClass}
            value={value.sexo}
            onChange={(e) => set('sexo', e.target.value as ClienteAssistidoEmpresaInput['sexo'])}
          >
            <option value="nao_informado">Não informado</option>
            <option value="feminino">Feminino</option>
            <option value="masculino">Masculino</option>
          </select>
        </Field>
        <Field label="Telefone">
          <input
            className={inputClass}
            inputMode="tel"
            value={value.telefone}
            onChange={(e) => set('telefone', e.target.value)}
          />
        </Field>
        <Field label="CEP">
          <input
            className={inputClass}
            inputMode="numeric"
            value={value.cep}
            onChange={(e) => set('cep', e.target.value)}
          />
        </Field>
        <Field label="Logradouro">
          <input
            className={inputClass}
            value={value.logradouro}
            onChange={(e) => set('logradouro', e.target.value)}
          />
        </Field>
        <Field label="Número">
          <input
            className={inputClass}
            value={value.numero}
            onChange={(e) => set('numero', e.target.value)}
          />
        </Field>
        <Field label="Complemento">
          <input
            className={inputClass}
            value={value.complemento}
            onChange={(e) => set('complemento', e.target.value)}
          />
        </Field>
        <Field label="Bairro">
          <input
            className={inputClass}
            value={value.bairro}
            onChange={(e) => set('bairro', e.target.value)}
          />
        </Field>
        <Field label="Cidade">
          <input
            className={inputClass}
            value={value.cidade}
            onChange={(e) => set('cidade', e.target.value)}
          />
        </Field>
        <Field label="UF">
          <input
            className={inputClass}
            maxLength={2}
            value={value.uf}
            onChange={(e) => set('uf', e.target.value.toUpperCase())}
          />
        </Field>
        <label className="grid gap-1 text-xs font-semibold text-text-muted md:col-span-2">
          <span>Necessidades de cuidado</span>
          <textarea
            className={`${inputClass} min-h-20 py-2`}
            value={value.necessidadesCuidado}
            onChange={(e) => set('necessidadesCuidado', e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-text-muted md:col-span-3">
          <span>Observações</span>
          <textarea
            className={`${inputClass} min-h-20 py-2`}
            value={value.observacoes}
            onChange={(e) => set('observacoes', e.target.value)}
          />
        </label>
      </div>
      {(error || mutation.isError) && (
        <p className="mt-3 text-sm text-danger">{error || 'Não foi possível salvar o cliente.'}</p>
      )}
      <Button className="mt-4" disabled={mutation.isPending} type="submit">
        {mutation.isPending ? 'Salvando…' : 'Salvar cliente assistido'}
      </Button>
    </form>
  );
}

export function CadastrosEmpresaPage() {
  const [aba, setAba] = useState<Aba>('familias');
  const [busca, setBusca] = useState('');
  const [familiaForm, setFamiliaForm] = useState(false);
  const [familiaEditando, setFamiliaEditando] = useState<string | null>(null);
  const [familiaDraft, setFamiliaDraft] = useState<FamiliaEmpresaInput>(familiaInicial);
  const [clienteForm, setClienteForm] = useState(false);
  const [clienteEditando, setClienteEditando] = useState<string | null>(null);
  const [clienteDraft, setClienteDraft] = useState<ClienteAssistidoEmpresaInput>(clienteInicial);
  const familias = useQuery({
    queryKey: ['cadastros-empresa', 'familias'],
    queryFn: () => listarFamiliasEmpresa(),
  });
  const clientes = useQuery({
    queryKey: ['cadastros-empresa', 'clientes'],
    queryFn: () => listarClientesEmpresa(),
  });
  const profissionais = useQuery({
    queryKey: ['admissoes', 'profissionais', 'central'],
    queryFn: () => listarProfissionaisEmpresa({ busca: '' }),
  });

  function editarFamilia(family: FamiliaEmpresa) {
    setFamiliaDraft(FamiliaEmpresaInputSchema.parse(family));
    setFamiliaEditando(family.id);
    setFamiliaForm(true);
  }
  function editarCliente(client: ClienteAssistidoEmpresa) {
    setClienteDraft(ClienteAssistidoEmpresaInputSchema.parse(client));
    setClienteEditando(client.id);
    setClienteForm(true);
  }
  const familyList = (familias.data ?? []).filter((item) =>
    item.nomeResponsavel.toLowerCase().includes(busca.toLowerCase()),
  );
  const clientList = (clientes.data ?? []).filter((item) =>
    item.nomeCompleto.toLowerCase().includes(busca.toLowerCase()),
  );
  const professionalList = (profissionais.data ?? []).filter((item) =>
    item.nomeCompleto.toLowerCase().includes(busca.toLowerCase()),
  );

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Área empresarial
        </p>
        <h2 className="mt-1 text-2xl font-semibold text-primary">Cadastros da empresa</h2>
        <p className="mt-1 text-sm text-text-muted">
          Organize famílias, clientes assistidos e profissionais em um único lugar.
        </p>
      </header>
      <nav
        className="flex flex-wrap gap-2 rounded-xl border border-border bg-bg-elevated p-2"
        aria-label="Tipos de cadastro"
      >
        {(
          [
            ['familias', UsersRound, 'Famílias'],
            ['clientes', HeartHandshake, 'Clientes assistidos'],
            ['profissionais', ClipboardCheck, 'Profissionais'],
          ] as const
        ).map(([value, Icon, label]) => (
          <Button
            key={value}
            variant={aba === value ? 'default' : 'ghost'}
            onClick={() => {
              setAba(value);
              setBusca('');
            }}
          >
            <Icon className="size-4" />
            {label}
          </Button>
        ))}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative min-w-64 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
          <input
            className={`${inputClass} pl-9`}
            placeholder={`Buscar ${aba === 'familias' ? 'família' : aba === 'clientes' ? 'cliente' : 'profissional'}`}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
        {aba === 'familias' && (
          <Button
            onClick={() => {
              setFamiliaDraft(familiaInicial);
              setFamiliaEditando(null);
              setFamiliaForm(true);
            }}
          >
            <Plus className="size-4" />
            Nova família
          </Button>
        )}
        {aba === 'clientes' && (
          <Button
            disabled={!familias.data?.length}
            onClick={() => {
              setClienteDraft(clienteInicial);
              setClienteEditando(null);
              setClienteForm(true);
            }}
          >
            <Plus className="size-4" />
            Novo cliente assistido
          </Button>
        )}
        {aba === 'profissionais' && (
          <Button asChild>
            <Link to="/empresa/profissionais/nova-entrevista">
              <Plus className="size-4" />
              Nova entrevista
            </Link>
          </Button>
        )}
      </div>
      {aba === 'familias' && familiaForm && (
        <FamiliaForm
          value={familiaDraft}
          editingId={familiaEditando}
          onChange={setFamiliaDraft}
          onCancel={() => setFamiliaForm(false)}
        />
      )}
      {aba === 'clientes' && clienteForm && (
        <ClienteForm
          value={clienteDraft}
          editingId={clienteEditando}
          familias={familias.data ?? []}
          onChange={setClienteDraft}
          onCancel={() => setClienteForm(false)}
        />
      )}
      {aba === 'clientes' && !familias.isLoading && familias.data?.length === 0 && (
        <p className="rounded-xl border border-warning/40 bg-bg-elevated p-4 text-sm">
          Cadastre primeiro a família ou responsável pelo cliente assistido.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {aba === 'familias' &&
          familyList.map((family) => (
            <article className="rounded-xl border border-border bg-bg-elevated p-4" key={family.id}>
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{family.nomeResponsavel}</h3>
                  <p className="text-xs text-text-muted">
                    {family.parentesco || 'Responsável'} · {family.telefone}
                  </p>
                </div>
                <Button
                  aria-label={`Editar ${family.nomeResponsavel}`}
                  size="sm"
                  variant="ghost"
                  onClick={() => editarFamilia(family)}
                >
                  <Pencil className="size-4" />
                </Button>
              </div>
              <dl className="mt-3 grid gap-1 text-xs">
                <div>
                  <dt className="inline font-semibold">CPF: </dt>
                  <dd className="inline">{formatCpf(family.cpf)}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Email: </dt>
                  <dd className="inline">{family.email || 'Não informado'}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Cidade: </dt>
                  <dd className="inline">
                    {family.cidade ? `${family.cidade}/${family.uf}` : 'Não informada'}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        {aba === 'clientes' &&
          clientList.map((client) => (
            <article className="rounded-xl border border-border bg-bg-elevated p-4" key={client.id}>
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{client.nomeCompleto}</h3>
                  <p className="text-xs text-text-muted">Responsável: {client.familiaNome}</p>
                </div>
                <Button
                  aria-label={`Editar ${client.nomeCompleto}`}
                  size="sm"
                  variant="ghost"
                  onClick={() => editarCliente(client)}
                >
                  <Pencil className="size-4" />
                </Button>
              </div>
              <dl className="mt-3 grid gap-1 text-xs">
                <div>
                  <dt className="inline font-semibold">Nascimento: </dt>
                  <dd className="inline">
                    {client.dataNascimento
                      ? new Date(`${client.dataNascimento}T12:00:00`).toLocaleDateString('pt-BR')
                      : 'Não informado'}
                  </dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Necessidades: </dt>
                  <dd className="inline">{client.necessidadesCuidado || 'Não informadas'}</dd>
                </div>
              </dl>
            </article>
          ))}
        {aba === 'profissionais' &&
          professionalList.map((professional) => (
            <Link
              className="rounded-xl border border-border bg-bg-elevated p-4 hover:border-primary"
              key={professional.id}
              to={
                professional.entrevistaId
                  ? `/empresa/entrevistas/${professional.entrevistaId}`
                  : '/empresa/profissionais'
              }
            >
              <h3 className="font-semibold">{professional.nomeCompleto || 'Rascunho sem nome'}</h3>
              <p className="mt-1 text-xs text-text-muted">
                {professional.categoria} · {professional.celular}
              </p>
              <p className="mt-3 text-xs">
                <strong>Status:</strong> {professional.status} · <strong>Login:</strong>{' '}
                {professional.possuiLogin ? 'vinculado' : 'não necessário'}
              </p>
            </Link>
          ))}
      </div>
      {((aba === 'familias' && !familias.isLoading && familyList.length === 0) ||
        (aba === 'clientes' && !clientes.isLoading && clientList.length === 0) ||
        (aba === 'profissionais' && !profissionais.isLoading && professionalList.length === 0)) && (
        <p className="rounded-xl border border-dashed border-border bg-bg-elevated p-8 text-center text-sm text-text-muted">
          Nenhum cadastro encontrado nesta seção.
        </p>
      )}
    </div>
  );
}
