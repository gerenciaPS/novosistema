import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';

import { listarNotificacoes } from './notificacoes-api';
import { useNotificationRealtime } from './notification-realtime';

export function NotificationBadge() {
  useNotificationRealtime();
  const query = useQuery({
    queryKey: ['notificacoes', 'nao-lidas'],
    queryFn: () => listarNotificacoes(false),
    refetchInterval: 60_000,
  });
  const total = query.data?.length ?? 0;
  return (
    <Link
      aria-label={`Notificacoes${total ? `, ${total} nao lidas` : ''}`}
      className="relative flex size-11 items-center justify-center rounded-md border border-border bg-bg-elevated text-text-muted shadow-sm transition hover:border-primary/40 hover:bg-primary-50 hover:text-primary"
      title="Notificacoes"
      to="/notificacoes"
    >
      <Bell aria-hidden="true" className="size-5" />
      {total > 0 && (
        <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-xs font-semibold text-white">
          {total > 99 ? '99+' : total}
        </span>
      )}
    </Link>
  );
}
