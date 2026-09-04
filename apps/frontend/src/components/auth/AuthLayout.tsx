import { HeartPulse, ShieldCheck } from 'lucide-react';
import { Outlet } from 'react-router-dom';

import { ThemeToggle } from '@/components/layout/ThemeToggle';

export function AuthLayout() {
  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border bg-bg-elevated p-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex size-11 items-center justify-center rounded-lg bg-primary-100 text-primary">
              <HeartPulse aria-hidden="true" className="size-5" />
            </div>
            <div>
              <p className="app-brand-title text-[22px] font-semibold leading-[1.1] text-primary">Quero Cuidar</p>
              <p className="mt-1 text-[13px] text-text-muted">Cuidado e gestão em um só lugar</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100dvh-77px)] max-w-5xl items-center gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:gap-12">
        <section className="hidden max-w-lg lg:block">
          <div className="mb-4 inline-flex size-12 items-center justify-center rounded-lg bg-primary-100 text-primary">
            <ShieldCheck aria-hidden="true" className="size-6" />
          </div>
          <h1 className="text-[22px] font-semibold leading-tight text-primary">
            Cuidado com identidade protegida.
          </h1>
          <p className="mt-4 text-base leading-7 text-text-muted">
            Cada acesso e confirmado antes que dados de familias, pacientes ou profissionais sejam
            disponibilizados.
          </p>
        </section>
        <Outlet />
      </main>
    </div>
  );
}
