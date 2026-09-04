import { Navigate } from 'react-router-dom';

import { useAuthStore } from '@/stores/auth-store';
import { PerfilFamiliaPage } from './PerfilFamiliaPage';
import { PerfilProfissionalPage } from './PerfilProfissionalPage';

export function PerfilOnboardingPage() {
  const usuario = useAuthStore((state) => state.usuario);
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo === 'familia') return <PerfilFamiliaPage />;
  if (['cuidador', 'tecnico', 'enfermeiro', 'assistente'].includes(usuario.tipo)) {
    return <PerfilProfissionalPage />;
  }
  return <Navigate replace to="/painel" />;
}
