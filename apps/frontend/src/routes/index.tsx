/* eslint-disable @typescript-eslint/no-explicit-any, max-lines */
import { Navigate, createBrowserRouter, RouterProvider } from 'react-router-dom';
import { lazy, Suspense } from 'react';

import { AuthLayout } from '@/components/auth/AuthLayout';
import { ProtectedRoute, RoleRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { RouteErrorPage } from '@/routes/RouteErrorPage';

const page = <T extends Record<string, unknown>, K extends keyof T>(
  loader: () => Promise<T>,
  name: K,
) => lazy(async () => ({ default: (await loader())[name] as React.ComponentType<any> }));
const AvaliarPlantaoPage = page(
  () => import('@/modules/avaliacoes/AvaliarPlantaoPage'),
  'AvaliarPlantaoPage',
);
const AvaliacoesRecebidasPage = page(
  () => import('@/modules/avaliacoes/AvaliacoesRecebidasPage'),
  'AvaliacoesRecebidasPage',
);
const FinanceiroPage = page(() => import('@/modules/financeiro/FinanceiroPage'), 'FinanceiroPage');
const CalendarioPage = page(() => import('@/modules/calendario/CalendarioPage'), 'CalendarioPage');
const EscalaFormPage = page(() => import('@/modules/calendario/EscalaFormPage'), 'EscalaFormPage');
const FinanceiroRedirect = page(
  () => import('@/modules/financeiro/FinanceiroRedirect'),
  'FinanceiroRedirect',
);
const AdminGestoresPage = page(
  () => import('@/modules/gestao-escala/AdminGestoresPage'),
  'AdminGestoresPage',
);
const AdminProfessionalVerificationPage = page(
  () => import('@/modules/perfil/AdminProfessionalVerificationPage'),
  'AdminProfessionalVerificationPage',
);
const ProfissionaisEmpresaPage = page(
  () => import('@/modules/admissoes/ProfissionaisEmpresaPage'),
  'ProfissionaisEmpresaPage',
);
const CadastrosEmpresaPage = page(
  () => import('@/modules/cadastros-empresa/CadastrosEmpresaPage'),
  'CadastrosEmpresaPage',
);
const EntrevistaAdmissaoPage = page(
  () => import('@/modules/admissoes/EntrevistaAdmissaoPage'),
  'EntrevistaAdmissaoPage',
);
const EntrevistaAdmissaoDetailPage = page(
  () => import('@/modules/admissoes/EntrevistaAdmissaoDetailPage'),
  'EntrevistaAdmissaoDetailPage',
);
const CompartilhamentoGestorPage = page(
  () => import('@/modules/gestao-escala/CompartilhamentoGestorPage'),
  'CompartilhamentoGestorPage',
);
const GestaoEscalasPage = page(
  () => import('@/modules/gestao-escala/GestaoEscalasPage'),
  'GestaoEscalasPage',
);
const MateriaisPage = page(() => import('@/modules/materiais/MateriaisPage'), 'MateriaisPage');
const ExternalAccessManagementPage = page(
  () => import('@/modules/notificacoes/ExternalAccessManagementPage'),
  'ExternalAccessManagementPage',
);
const ExternalAccessPage = page(
  () => import('@/modules/notificacoes/ExternalAccessPage'),
  'ExternalAccessPage',
);
const ExternalContactsPage = page(
  () => import('@/modules/notificacoes/ExternalContactsPage'),
  'ExternalContactsPage',
);
const NotificationSettingsPage = page(
  () => import('@/modules/notificacoes/NotificationSettingsPage'),
  'NotificationSettingsPage',
);
const NotificacoesPage = page(
  () => import('@/modules/notificacoes/NotificacoesPage'),
  'NotificacoesPage',
);
const PerfilOnboardingPage = page(
  () => import('@/modules/perfil/PerfilOnboardingPage'),
  'PerfilOnboardingPage',
);
const PaymentPage = page(() => import('@/modules/pagamentos/PaymentPage'), 'PaymentPage');
const PacienteDetailPage = page(
  () => import('@/modules/pacientes/PacienteDetailPage'),
  'PacienteDetailPage',
);
const PacienteFormPage = page(
  () => import('@/modules/pacientes/PacienteFormPage'),
  'PacienteFormPage',
);
const PacientesListPage = page(
  () => import('@/modules/pacientes/PacientesListPage'),
  'PacientesListPage',
);
const PlantaoDetailPage = page(
  () => import('@/modules/plantoes/PlantaoDetailPage'),
  'PlantaoDetailPage',
);
const PlantaoFormPage = page(() => import('@/modules/plantoes/PlantaoFormPage'), 'PlantaoFormPage');
const PlantoesListPage = page(
  () => import('@/modules/plantoes/PlantoesListPage'),
  'PlantoesListPage',
);
const PresencaPage = page(() => import('@/modules/presenca/PresencaPage'), 'PresencaPage');
const ProntuarioHistoryPage = page(
  () => import('@/modules/prontuarios/ProntuarioHistoryPage'),
  'ProntuarioHistoryPage',
);
const ProntuarioPage = page(() => import('@/modules/prontuarios/ProntuarioPage'), 'ProntuarioPage');
const BuscarProfissionaisPage = page(
  () => import('@/modules/profissionais/BuscarProfissionaisPage'),
  'BuscarProfissionaisPage',
);
const ProfissionalDetailPage = page(
  () => import('@/modules/profissionais/ProfissionalDetailPage'),
  'ProfissionalDetailPage',
);
const HomePage = page(() => import('@/routes/HomePage'), 'HomePage');
const MfaSettingsPage = page(() => import('@/routes/MfaSettingsPage'), 'MfaSettingsPage');
const ForgotPasswordPage = page(
  () => import('@/routes/auth/ForgotPasswordPage'),
  'ForgotPasswordPage',
);
const LoginPage = page(() => import('@/routes/auth/LoginPage'), 'LoginPage');
const MfaChallengePage = page(() => import('@/routes/auth/MfaChallengePage'), 'MfaChallengePage');
const RegisterPage = page(() => import('@/routes/auth/RegisterPage'), 'RegisterPage');
const ResetPasswordPage = page(
  () => import('@/routes/auth/ResetPasswordPage'),
  'ResetPasswordPage',
);
const VerifyEmailPage = page(() => import('@/routes/auth/VerifyEmailPage'), 'VerifyEmailPage');

const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    errorElement: <RouteErrorPage returnTo="/login" />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/registro', element: <RegisterPage /> },
      { path: '/verificar-email', element: <VerifyEmailPage /> },
      { path: '/esqueci-senha', element: <ForgotPasswordPage /> },
      { path: '/redefinir-senha', element: <ResetPasswordPage /> },
      { path: '/mfa', element: <MfaChallengePage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: '/painel',
        element: (
          <AppShell>
            <HomePage />
          </AppShell>
        ),
      },
      {
        path: '/perfil/completar',
        element: (
          <AppShell>
            <PerfilOnboardingPage />
          </AppShell>
        ),
      },
      {
        path: '/gestao-escalas',
        element: (
          <RoleRoute allowed={['gestor_escala', 'admin']}>
            <AppShell>
              <GestaoEscalasPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/compartilhamento-gestor',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <CompartilhamentoGestorPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/administracao/gestores',
        element: (
          <RoleRoute allowed={['admin']}>
            <AppShell>
              <AdminGestoresPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/administracao/verificacoes',
        element: (
          <RoleRoute allowed={['admin']}>
            <AppShell>
              <AdminProfessionalVerificationPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/empresa/cadastros',
        element: (
          <RoleRoute allowed={['gestor_escala', 'admin']}>
            <AppShell>
              <CadastrosEmpresaPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/empresa/profissionais',
        element: (
          <RoleRoute allowed={['gestor_escala', 'admin']}>
            <AppShell>
              <ProfissionaisEmpresaPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/empresa/profissionais/nova-entrevista',
        element: (
          <RoleRoute allowed={['gestor_escala', 'admin']}>
            <AppShell>
              <EntrevistaAdmissaoPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/empresa/entrevistas/:entrevistaId',
        element: (
          <RoleRoute allowed={['gestor_escala', 'admin']}>
            <AppShell>
              <EntrevistaAdmissaoDetailPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/empresa/entrevistas/:entrevistaId/editar',
        element: (
          <RoleRoute allowed={['gestor_escala', 'admin']}>
            <AppShell>
              <EntrevistaAdmissaoPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/financeiro',
        element: <FinanceiroRedirect />,
      },
      {
        path: '/calendario',
        element: (
          <RoleRoute allowed={['familia']} redirectTo="/plantoes">
            <AppShell>
              <CalendarioPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:pacienteId/calendario',
        element: (
          <RoleRoute allowed={['familia']} redirectTo="/plantoes">
            <AppShell>
              <CalendarioPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:pacienteId/escalas/nova',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <EscalaFormPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:pacienteId/escalas/:escalaId/editar',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <EscalaFormPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/financeiro/familia',
        element: (
          <RoleRoute allowed={['familia']} redirectTo="/financeiro">
            <AppShell>
              <FinanceiroPage perfil="familia" />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/financeiro/profissional',
        element: (
          <RoleRoute allowed={['cuidador', 'tecnico', 'enfermeiro']} redirectTo="/financeiro">
            <AppShell>
              <FinanceiroPage perfil="profissional" />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <PacientesListPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/novo',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <PacienteFormPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:id',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <PacienteDetailPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:id/editar',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <PacienteFormPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:id/materiais',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <MateriaisPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/pacientes/:id/historico',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <ProntuarioHistoryPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes',
        element: (
          <RoleRoute allowed={['familia', 'cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <PlantoesListPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/novo',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <PlantaoFormPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id',
        element: (
          <RoleRoute allowed={['familia', 'cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <PlantaoDetailPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/checkin',
        element: (
          <RoleRoute allowed={['cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <PresencaPage tipo="checkin" />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/checkin-excepcional',
        element: (
          <RoleRoute allowed={['cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <PresencaPage excepcional tipo="checkin" />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/checkout',
        element: (
          <RoleRoute allowed={['cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <PresencaPage tipo="checkout" />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/checkout-excepcional',
        element: (
          <RoleRoute allowed={['cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <PresencaPage excepcional tipo="checkout" />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/prontuario',
        element: (
          <RoleRoute allowed={['cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <ProntuarioPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/pagar',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <PaymentPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/plantoes/:id/avaliar',
        element: (
          <RoleRoute allowed={['familia', 'cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <AvaliarPlantaoPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/avaliacoes',
        element: (
          <RoleRoute allowed={['familia', 'cuidador', 'tecnico', 'enfermeiro']}>
            <AppShell>
              <AvaliacoesRecebidasPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/buscar',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <BuscarProfissionaisPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/favoritos',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <BuscarProfissionaisPage favoritesOnly />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/profissionais/:profissionalId',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <ProfissionalDetailPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/seguranca/mfa',
        element: (
          <AppShell>
            <MfaSettingsPage />
          </AppShell>
        ),
      },
      {
        path: '/notificacoes',
        element: (
          <AppShell>
            <NotificacoesPage />
          </AppShell>
        ),
      },
      {
        path: '/configuracoes/notificacoes',
        element: (
          <AppShell>
            <NotificationSettingsPage />
          </AppShell>
        ),
      },
      {
        path: '/configuracoes/contatos-externos',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <ExternalContactsPage />
            </AppShell>
          </RoleRoute>
        ),
      },
      {
        path: '/configuracoes/acessos-externos',
        element: (
          <RoleRoute allowed={['familia']}>
            <AppShell>
              <ExternalAccessManagementPage />
            </AppShell>
          </RoleRoute>
        ),
      },
    ],
  },
  { path: '/', element: <Navigate replace to="/painel" /> },
  { path: '/acesso-externo', element: <ExternalAccessPage /> },
  { path: '*', element: <Navigate replace to="/" /> },
]);

export function AppRoutes() {
  return (
    <Suspense fallback={<p className="p-6 text-text-muted">Carregando pagina...</p>}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
