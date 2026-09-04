import { Navigate } from 'react-router-dom';

import { useAuthStore } from '@/stores/auth-store';

const TIPOS_PROFISSIONAIS = new Set(['cuidador', 'tecnico', 'enfermeiro', 'assistente']);

export function FinanceiroRedirect() {
  const tipo = useAuthStore((state) => state.usuario?.tipo);
  if (tipo === 'familia') return <Navigate replace to="/financeiro/familia" />;
  if (tipo && TIPOS_PROFISSIONAIS.has(tipo)) {
    return <Navigate replace to="/financeiro/profissional" />;
  }
  return <Navigate replace to="/painel" />;
}
