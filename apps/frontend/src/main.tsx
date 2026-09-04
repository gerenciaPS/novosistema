import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { AuthBootstrap } from '@/components/auth/AuthBootstrap';
import { queryClient } from '@/lib/query-client';
import { aplicarTema, useThemeStore } from '@/lib/theme';
import { AppRoutes } from '@/routes';
import '@/styles/globals.css';

aplicarTema(useThemeStore.getState().theme);
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthBootstrap>
        <AppRoutes />
      </AuthBootstrap>
    </QueryClientProvider>
  </StrictMode>,
);
