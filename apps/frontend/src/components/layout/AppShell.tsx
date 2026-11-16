import {
  CircleDollarSign,
  Heart,
  HeartPulse,
  House,
  LogOut,
  CalendarDays,
  Search,
  Share2,
  ShieldCheck,
  Stethoscope,
  Star,
  UserRound,
  UsersRound,
  UserCog,
  FileCheck2,
  ClipboardCheck,
} from 'lucide-react';
import type { TipoUsuario } from '@quero-cuidar/shared';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { logout } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { ThemeToggle } from './ThemeToggle';
import { NotificationBadge } from '@/modules/notificacoes/NotificationBadge';

interface AppShellProps {
  children: ReactNode;
}

const TIPOS_FINANCEIRO = new Set<TipoUsuario>(['familia', 'cuidador', 'tecnico', 'enfermeiro']);
const TIPOS_PROFISSIONAIS = new Set<TipoUsuario>(['cuidador', 'tecnico', 'enfermeiro']);
const TIPOS_COM_PERFIL_EDITAVEL = new Set<TipoUsuario>([
  'familia',
  'cuidador',
  'tecnico',
  'enfermeiro',
  'assistente',
]);

function usesStandaloneScaleShell(tipo?: TipoUsuario) {
  return tipo === 'gestor_escala' || tipo === 'admin';
}

function ProfileNavigation({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <Button asChild size="sm" variant="ghost">
      <Link to="/perfil/completar">
        <UserRound aria-hidden="true" className="size-4 text-primary-500" />
        Meu perfil
      </Link>
    </Button>
  );
}

function RoleNavigation({ tipo }: { tipo?: TipoUsuario }) {
  if (tipo === 'familia') {
    return (
      <>
        <Button asChild size="sm" variant="ghost">
          <Link to="/pacientes">
            <UsersRound aria-hidden="true" className="size-4 text-secondary" />
            Assistidos
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/buscar">
            <Search aria-hidden="true" className="size-4 text-warning" />
            Buscar
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/calendario">
            <CalendarDays aria-hidden="true" className="size-4 text-info" />
            Calendário
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/plantoes">
            <Stethoscope aria-hidden="true" className="size-4 text-danger" />
            Plantoes
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/favoritos">
            <Heart aria-hidden="true" className="size-4 text-danger/80" />
            Favoritos
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/compartilhamento-gestor">
            <Share2 aria-hidden="true" className="size-4 text-info/80" />
            Compartilhamento
          </Link>
        </Button>
      </>
    );
  }
  if (tipo && TIPOS_PROFISSIONAIS.has(tipo)) {
    return (
      <Button asChild size="sm" variant="ghost">
        <Link to="/plantoes">
          <Stethoscope aria-hidden="true" className="size-4 text-danger" />
          Plantoes
        </Link>
      </Button>
    );
  }
  if (tipo === 'gestor_escala') {
    return (
      <>
        <Button asChild size="sm" variant="ghost">
          <Link to="/gestao-escalas">
            <CalendarDays aria-hidden="true" className="size-4 text-info" />
            Gestão de escalas
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/empresa/cadastros">
            <ClipboardCheck aria-hidden="true" className="size-4 text-secondary" />
            Cadastros
          </Link>
        </Button>
      </>
    );
  }
  if (tipo === 'admin') {
    return (
      <>
        <Button asChild size="sm" variant="ghost">
          <Link to="/gestao-escalas">
            <CalendarDays aria-hidden="true" className="size-4 text-info" />
            Gestão de escalas
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/administracao/gestores">
            <UserCog aria-hidden="true" className="size-4 text-secondary" />
            Gestores
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/administracao/verificacoes">
            <FileCheck2 aria-hidden="true" className="size-4 text-warning" />
            Verificações
          </Link>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to="/empresa/cadastros">
            <ClipboardCheck aria-hidden="true" className="size-4 text-secondary" />
            Cadastros
          </Link>
        </Button>
      </>
    );
  }
  return null;
}

export function AppShell({ children }: AppShellProps) {
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const location = useLocation();
  const financeiroDisponivel = TIPOS_FINANCEIRO.has(usuario?.tipo ?? 'admin');
  const avaliacoesDisponiveis = financeiroDisponivel;
  const perfilEditavel = TIPOS_COM_PERFIL_EDITAVEL.has(usuario?.tipo ?? 'admin');

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  if (usesStandaloneScaleShell(usuario?.tipo) && location.pathname === '/gestao-escalas') {
    return <div className="min-h-dvh">{children}</div>;
  }

  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="sticky top-0 z-40 border-b border-border bg-bg-elevated px-4 py-4">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex size-11 items-center justify-center rounded-lg bg-primary-100 text-primary">
              <HeartPulse aria-hidden="true" className="size-6" />
            </div>
            <div>
              <h1 className="app-brand-title text-[22px] font-semibold leading-[1.1] text-primary">
                Quero Cuidar
              </h1>
              <p className="mt-1 text-[13px] text-text-muted">Cuidado e gestão em um só lugar</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-52 truncate text-sm text-text-muted md:block">
              {usuario?.email}
            </span>
            <ThemeToggle />
            <NotificationBadge />
            <Button
              aria-label="Sair"
              size="sm"
              title="Sair"
              variant="outline"
              onClick={() => void handleLogout()}
            >
              <LogOut aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
        <nav
          aria-label="Navegacao principal"
          className="mx-auto mt-4 flex max-w-[1600px] flex-wrap gap-1 border-t border-border pt-4"
        >
          <Button asChild size="sm" variant="ghost">
            <Link to="/painel">
              <House aria-hidden="true" className="size-4 text-primary" />
              Painel
            </Link>
          </Button>
          <RoleNavigation tipo={usuario?.tipo} />
          {financeiroDisponivel && (
            <Button asChild size="sm" variant="ghost">
              <Link to="/financeiro">
                <CircleDollarSign aria-hidden="true" className="size-4 text-secondary" />
                Financeiro
              </Link>
            </Button>
          )}
          {avaliacoesDisponiveis && (
            <Button asChild size="sm" variant="ghost">
              <Link to="/avaliacoes">
                <Star aria-hidden="true" className="size-4 text-warning" />
                Avaliações
              </Link>
            </Button>
          )}
          <ProfileNavigation visible={perfilEditavel} />
          <Button asChild size="sm" variant="ghost">
            <Link to="/seguranca/mfa">
              <ShieldCheck aria-hidden="true" className="size-4 text-danger" />
              Seguranca
            </Link>
          </Button>
        </nav>
      </header>
      <main className="mx-auto max-w-[1600px] p-4">{children}</main>
    </div>
  );
}
