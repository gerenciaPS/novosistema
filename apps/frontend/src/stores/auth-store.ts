import type { Usuario } from '@quero-cuidar/shared';
import { create } from 'zustand';

interface AuthState {
  accessToken: string | null;
  usuario: Usuario | null;
  mfaPending: { accessToken: string; factorId: string } | null;
  initialized: boolean;
  setSession: (accessToken: string, usuario: Usuario) => void;
  setMfaPending: (accessToken: string, factorId: string) => void;
  clearSession: () => void;
  setInitialized: (initialized: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  usuario: null,
  mfaPending: null,
  initialized: false,
  setSession: (accessToken, usuario) => set({ accessToken, usuario, mfaPending: null }),
  setMfaPending: (accessToken, factorId) =>
    set({ accessToken: null, usuario: null, mfaPending: { accessToken, factorId } }),
  clearSession: () => set({ accessToken: null, usuario: null, mfaPending: null }),
  setInitialized: (initialized) => set({ initialized }),
}));
