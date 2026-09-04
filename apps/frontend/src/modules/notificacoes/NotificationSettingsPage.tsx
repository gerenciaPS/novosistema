import type { PreferenciasNotificacao } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Clock3, ContactRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { env } from '@/lib/env';
import { useAuthStore } from '@/stores/auth-store';
import {
  atualizarPreferenciasNotificacao,
  inscreverWebPush,
  obterPreferenciasNotificacao,
} from './notificacoes-api';

function vapidBytes(value: string) {
  const padded = `${value}${'='.repeat((4 - (value.length % 4)) % 4)}`;
  const binary = atob(padded.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function NotificationSettingsPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [form, setForm] = useState<PreferenciasNotificacao | null>(null);
  const [pushMessage, setPushMessage] = useState('');
  const query = useQuery({
    queryKey: ['preferencias-notificacao'],
    queryFn: obterPreferenciasNotificacao,
  });
  useEffect(() => {
    if (query.data && !form) setForm(query.data);
  }, [form, query.data]);
  const salvar = useMutation({
    mutationFn: atualizarPreferenciasNotificacao,
    onSuccess: async (data) => {
      setForm(data);
      await queryClient.invalidateQueries({ queryKey: ['preferencias-notificacao'] });
    },
  });
  const ativarPush = useMutation({
    mutationFn: async () => {
      if (!env.VITE_VAPID_PUBLIC_KEY) throw new Error('Chave Web Push nao configurada.');
      if (!('serviceWorker' in navigator) || !('PushManager' in window))
        throw new Error('Este navegador nao oferece Web Push.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Permissao de notificacoes nao concedida.');
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidBytes(env.VITE_VAPID_PUBLIC_KEY),
      });
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth)
        throw new Error('Inscricao push incompleta.');
      return inscreverWebPush({
        endpoint: json.endpoint,
        expirationTime: json.expirationTime,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      });
    },
    onSuccess: () => setPushMessage('Notificacoes push ativadas neste dispositivo.'),
  });
  if (!usuario) return <Navigate replace to="/login" />;

  const toggle = (key: 'push' | 'email' | 'whatsapp') =>
    setForm((current) => (current ? { ...current, [key]: !current[key] } : current));
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Configuracoes</p>
        <h2 className="mt-2 text-3xl font-semibold">Preferencias de notificacao</h2>
      </header>
      {form && (
        <section className="grid gap-3 rounded-lg border border-border p-4">
          {(['push', 'email', 'whatsapp'] as const).map((canal) => (
            <label
              className="flex min-h-12 items-center justify-between gap-3 rounded-md bg-surface px-3 capitalize"
              key={canal}
            >
              {canal}
              <input checked={form[canal]} type="checkbox" onChange={() => toggle(canal)} />
            </label>
          ))}
          <div className="grid gap-3 rounded-md border border-border p-3">
            <label className="flex min-h-12 items-center justify-between gap-3">
              <span>
                <span className="flex items-center gap-2 font-medium">
                  <Clock3 aria-hidden="true" className="size-4" /> Resumo diário por email
                </span>
                <span className="mt-1 block text-sm text-text-muted">
                  Receba apenas contagens de avisos pendentes e plantões das próximas 24 horas.
                </span>
              </span>
              <input
                checked={form.resumoDiarioEmail}
                disabled={!form.email}
                type="checkbox"
                onChange={() =>
                  setForm((current) =>
                    current
                      ? { ...current, resumoDiarioEmail: !current.resumoDiarioEmail }
                      : current,
                  )
                }
              />
            </label>
            <label className="grid gap-1 text-sm" htmlFor="horario-resumo">
              Horário do resumo
              <select
                className="min-h-11 rounded-md border border-border bg-background px-3"
                disabled={!form.email || !form.resumoDiarioEmail}
                id="horario-resumo"
                value={form.horarioResumo}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, horarioResumo: Number(event.target.value) } : current,
                  )
                }
              >
                {Array.from({ length: 24 }, (_, hora) => hora).map((hora) => (
                  <option key={hora} value={hora}>
                    {String(hora).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
              <span className="text-text-muted">Horário de Brasília.</span>
            </label>
          </div>
          <Button disabled={salvar.isPending} onClick={() => salvar.mutate(form)}>
            {salvar.isPending ? 'Salvando...' : 'Salvar preferencias'}
          </Button>
        </section>
      )}
      <section className="grid gap-3 rounded-lg border border-border p-4">
        <h3 className="flex items-center gap-2 font-semibold">
          <BellRing className="size-5" /> Web Push
        </h3>
        <p className="text-sm text-text-muted">
          Ative avisos neste navegador mesmo quando a plataforma estiver em segundo plano.
        </p>
        <Button
          variant="outline"
          disabled={ativarPush.isPending}
          onClick={() => ativarPush.mutate()}
        >
          Ativar neste dispositivo
        </Button>
        {pushMessage && <p className="text-sm text-success">{pushMessage}</p>}
      </section>
      {usuario.tipo === 'familia' && (
        <section className="grid gap-3 sm:grid-cols-2">
          <Button asChild variant="outline">
            <Link to="/configuracoes/contatos-externos">
              <ContactRound className="size-4" />
              Contatos externos
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/configuracoes/acessos-externos">
              <ShieldCheck className="size-4" />
              Equipe multidisciplinar
            </Link>
          </Button>
        </section>
      )}
      {(query.error || salvar.error || ativarPush.error) && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            query.error || salvar.error || ativarPush.error,
            'Nao foi possivel salvar as configuracoes.',
          )}
        </p>
      )}
    </div>
  );
}
