import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, CheckCircle2, Search, ShieldCheck, UserRound } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { HelpTooltip } from '@/components/ui/help-tooltip';
import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { getPerfil } from '@/modules/perfil/perfil-api';
import { ProfessionalDashboard } from './ProfessionalDashboard';
import { useAuthStore } from '@/stores/auth-store';

const accountNames = {
  familia: 'Familia',
  cuidador: 'Cuidador(a)',
  tecnico: 'Tecnico(a) de enfermagem',
  enfermeiro: 'Enfermeiro(a)',
  assistente: 'Profissional assistente',
  gestor_escala: 'Gestor(a) de escala',
  empresa: 'Empresa',
  admin: 'Administrador',
};

function painelContent(tipo: keyof typeof accountNames) {
  if (tipo === 'familia') {
    return {
      rotulo: 'Painel da familia',
      titulo: 'Seu cadastro esta pronto.',
      descricao: 'Cadastre e acompanhe as pessoas que receberao os cuidados.',
    };
  }
  if (tipo === 'gestor_escala') {
    return {
      rotulo: 'Painel de gestão',
      titulo: 'Central de escalas preparada.',
      descricao: 'Acompanhe somente as famílias vinculadas e os dados que elas autorizaram.',
    };
  }
  if (tipo === 'admin') {
    return {
      rotulo: 'Painel administrativo',
      titulo: 'Administração da plataforma.',
      descricao: 'Gerencie gestores de escala e verificações profissionais em um único lugar.',
    };
  }
  if (tipo === 'empresa') {
    return {
      rotulo: 'Painel da empresa',
      titulo: 'Conta empresarial.',
      descricao: 'Acompanhe seu acesso institucional e a segurança da conta.',
    };
  }
  return {
    rotulo: 'Painel profissional',
    titulo: 'Bem-vindo ao Quero Cuidar.',
    descricao: 'Acompanhe seu cadastro, seguranca e proximas atividades em um unico lugar.',
  };
}

function useHomeData() {
  const usuario = useAuthStore((state) => state.usuario);
  const familia = usuario?.tipo === 'familia';
  const profissional = Boolean(
    usuario && ['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo),
  );
  const perfilQuery = useQuery({
    queryKey: ['perfil'],
    queryFn: getPerfil,
    enabled: familia || profissional,
  });
  const pacientesQuery = useQuery({
    queryKey: ['pacientes'],
    queryFn: listarPacientes,
    enabled: familia,
  });
  const nomeResponsavel = perfilQuery.data?.nomeCompleto;
  const pacientes = pacientesQuery.data ?? [];

  return { usuario, familia, profissional, nomeResponsavel, pacientes };
}

export function HomePage() {
  const { usuario, familia, profissional, nomeResponsavel, pacientes } = useHomeData();

  if (usuario && !usuario.perfilCompleto) return <Navigate replace to="/perfil/completar" />;
  if (!usuario) return null;

  const gestor = usuario.tipo === 'gestor_escala';
  const perfilEditavel = ['familia', 'cuidador', 'tecnico', 'enfermeiro', 'assistente'].includes(
    usuario.tipo,
  );
  const content = painelContent(usuario.tipo);

  return (
    <div className="grid gap-4">
      <section className="grid gap-2 border-b border-border pb-4">
        <p className="text-[13px] font-semibold uppercase text-primary">{content.rotulo}</p>
        <h2 className="max-w-3xl text-[22px] font-semibold leading-tight">{content.titulo}</h2>
        <p className="max-w-3xl text-base leading-7 text-text-muted">{content.descricao}</p>
      </section>

      <section className="grid gap-4 rounded-lg border border-border border-l-2 border-l-primary bg-bg-elevated p-4 md:grid-cols-[1fr_auto] md:items-center">
        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-100 text-primary">
            <UserRound aria-hidden="true" className="size-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h3 className="text-sm font-bold">Meu perfil</h3>
              <HelpTooltip
                label="Meu perfil"
                text="Estes são os seus dados de cadastro na plataforma."
              />
            </div>
            <dl className="mt-2 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
              {nomeResponsavel && (
                <div>
                  <dt className="text-text-muted">Nome</dt>
                  <dd className="font-semibold">{nomeResponsavel}</dd>
                </div>
              )}
              <div>
                <dt className="text-text-muted">Conta</dt>
                <dd className="font-medium">{accountNames[usuario.tipo]}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Status</dt>
                <dd className="flex items-center gap-1 font-medium text-success">
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                  Completo
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Email</dt>
                <dd className="break-all font-medium">{usuario.email}</dd>
              </div>
            </dl>
          </div>
        </div>
        {perfilEditavel && (
          <Button asChild className="w-full md:w-auto" variant="outline">
            <Link to="/perfil/completar">Ver ou editar perfil</Link>
          </Button>
        )}
      </section>

      {familia && (
        <>
          <section className="grid gap-4 rounded-lg border border-border border-l-2 border-l-secondary bg-bg-elevated p-4">
            <div className="flex items-start gap-3">
              <CalendarPlus aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-secondary" />
              <div>
                <div className="flex items-center gap-1">
                  <h3 className="text-sm font-bold">Pessoa assistida</h3>
                  <HelpTooltip
                    label="Pessoa assistida"
                    text="Aqui ficam os dados de quem recebe os cuidados — a plataforma gerencia os cuidados dessa(s) pessoa(s)."
                  />
                </div>
                <p className="mt-1 text-sm text-text-muted">
                  Gerencie dados pessoais, necessidades de cuidado e contatos.
                </p>
                {pacientes.length > 0 && (
                  <ul className="mt-3 grid gap-1.5" aria-label="Pessoas assistidas cadastradas">
                    {pacientes.map((paciente) => (
                      <li className="font-semibold text-text" key={paciente.id}>
                        {paciente.nomeCompleto}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div>
              <Button asChild>
                <Link to="/pacientes">Gerenciar clientes assistidos</Link>
              </Button>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-lg border border-border border-l-2 border-l-warning bg-bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Search aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-warning" />
              <div>
                <div className="flex items-center gap-1">
                  <h3 className="text-sm font-bold">Buscar profissionais</h3>
                  <HelpTooltip
                    label="Buscar profissionais"
                    text="Encontre cuidadores, técnicos e enfermeiros disponíveis para contratar."
                  />
                </div>
                <p className="mt-1 text-sm text-text-muted">
                  Encontre cuidadores, técnicos e enfermeiros disponíveis.
                </p>
              </div>
            </div>
            <Button asChild className="w-full sm:w-auto" variant="outline">
              <Link to="/buscar">Buscar profissionais</Link>
            </Button>
          </section>
        </>
      )}

      {profissional && <ProfessionalDashboard usuarioId={usuario.id} />}

      {gestor && (
        <section className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4">
          <h3 className="text-sm font-bold">Gestão de escalas</h3>
          <p className="text-sm text-text-muted">
            Dados financeiros, cobranças e repasses não são disponibilizados para este perfil.
          </p>
          <Button asChild className="w-fit">
            <Link to="/gestao-escalas">Abrir central de escalas</Link>
          </Button>
        </section>
      )}

      <section className="flex flex-col gap-4 rounded-lg border border-border border-l-2 border-l-danger bg-bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck aria-hidden="true" className="size-6 shrink-0 text-danger" />
          <div>
            <div className="flex items-center gap-1">
              <h3 className="text-sm font-bold">Seguranca da conta</h3>
              <HelpTooltip
                label="Segurança da conta"
                text="Configurações de senha e proteção do seu acesso à plataforma."
              />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {usuario.mfaAtivo
                ? 'Autenticacao em duas etapas ativa.'
                : 'Autenticacao em duas etapas ainda nao configurada.'}
            </p>
          </div>
        </div>
        <Button asChild className="w-full sm:w-auto" variant="outline">
          <Link to="/seguranca/mfa">Gerenciar seguranca</Link>
        </Button>
      </section>
    </div>
  );
}
