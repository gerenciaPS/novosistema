import type { TipoUsuario } from '@quero-cuidar/shared';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuthStore } from '@/stores/auth-store';

export function ProtectedRoute() {
  const usuario = useAuthStore((state) => state.usuario);
  const mfaPending = useAuthStore((state) => state.mfaPending);
  const location = useLocation();

  if (mfaPending) return <Navigate replace state={{ from: location.pathname }} to="/mfa" />;
  if (!usuario) return <Navigate replace state={{ from: location.pathname }} to="/login" />;
  return <Outlet />;
}

export function RoleRoute({
  allowed,
  children,
  redirectTo = '/painel',
}: {
  allowed: TipoUsuario[];
  children: ReactNode;
  redirectTo?: string;
}) {
  const usuario = useAuthStore((state) => state.usuario);
  if (!usuario) return <Navigate replace to="/login" />;
  if (!allowed.includes(usuario.tipo)) return <Navigate replace to={redirectTo} />;
  return children;
}
