import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { getSupabaseClient } from '@/lib/supabase-storage';
import { useAuthStore } from '@/stores/auth-store';

const queryKey = ['notificacoes'] as const;

export function useNotificationRealtime() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const usuarioId = useAuthStore((state) => state.usuario?.id);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken || !usuarioId) return;

    let active = true;
    let cleanup: (() => void) | undefined;

    void getSupabaseClient()
      .then(async (client) => {
        await client.realtime.setAuth(accessToken);
        if (!active) return;

        const channel = client
          .channel(`notificacoes:${usuarioId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'notificacoes',
              filter: `usuario_id=eq.${usuarioId}`,
            },
            () => void queryClient.invalidateQueries({ queryKey }),
          )
          .subscribe((status) => {
            if (['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) {
              void queryClient.invalidateQueries({ queryKey });
            }
          });
        cleanup = () => void client.removeChannel(channel);
        if (!active) cleanup();
      })
      .catch(() => void queryClient.invalidateQueries({ queryKey }));

    return () => {
      active = false;
      cleanup?.();
    };
  }, [accessToken, queryClient, usuarioId]);
}
