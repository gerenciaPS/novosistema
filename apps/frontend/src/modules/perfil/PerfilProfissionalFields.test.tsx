import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import type { ProfissionalFormValues } from './PerfilProfissionalFields';
import { ProfessionalActivityFields } from './PerfilProfissionalExperienceFields';
import { ProfessionalTypeFields } from './PerfilProfissionalTypeFields';
import { profissionalDefaults } from './profissional-form';

function TypeHarness({
  tipo,
  defaults = {},
}: {
  tipo: string;
  defaults?: Partial<ProfissionalFormValues>;
}) {
  const form = useForm<ProfissionalFormValues>({
    defaultValues: { ...profissionalDefaults, ...defaults },
  });
  return (
    <ProfessionalTypeFields
      errors={form.formState.errors}
      register={form.register}
      tipo={tipo}
      watch={form.watch}
    />
  );
}

function ActivityHarness({ tipo }: { tipo: string }) {
  const form = useForm<ProfissionalFormValues>({ defaultValues: profissionalDefaults });
  return (
    <ProfessionalActivityFields
      errors={form.formState.errors}
      register={form.register}
      tipo={tipo}
    />
  );
}

describe('campos condicionais do perfil profissional', () => {
  it('identifica cuidador como profissional de plantao sem exigir COREN', () => {
    render(<TypeHarness tipo="cuidador" />);

    expect(screen.getByText('Cuidador(a)')).toBeInTheDocument();
    expect(screen.getByText(/COREN nao e exigido/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Numero do registro')).toBeNull();
  });

  it('abre registro profissional para integrante da equipe multidisciplinar com conselho', () => {
    render(
      <TypeHarness
        tipo="assistente"
        defaults={{ profissaoAssistente: 'psicologo', conselho: 'CRP' }}
      />,
    );

    expect(screen.getByText(/nao participa da escala regular/)).toBeInTheDocument();
    expect(screen.getByLabelText('Numero do registro')).toBeInTheDocument();
    expect(screen.getByText('Conselho aplicavel: CRP.')).toBeInTheDocument();
  });

  it('mostra disponibilidade somente para profissional do cuidado', () => {
    const { rerender } = render(<ActivityHarness tipo="assistente" />);
    expect(screen.getByText('Atuacao assistencial')).toBeInTheDocument();
    expect(screen.queryByText('Disponibilidade para plantoes')).toBeNull();

    rerender(<ActivityHarness tipo="enfermeiro" />);
    expect(screen.getByText('Disponibilidade para plantoes')).toBeInTheDocument();
  });
});
