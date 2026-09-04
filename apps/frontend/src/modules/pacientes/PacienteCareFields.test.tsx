import type { CriarPacienteInput } from '@quero-cuidar/shared';
import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { PatientCareFields, PatientResponsibleFields } from './PacienteCareFields';

function CareHarness() {
  const form = useForm<CriarPacienteInput>();
  return <PatientCareFields errors={form.formState.errors} imc={25.71} register={form.register} />;
}

function ResponsibleHarness() {
  const form = useForm<CriarPacienteInput>();
  return (
    <PatientResponsibleFields
      errors={form.formState.errors}
      register={form.register}
      suggestedType="tipo3"
    />
  );
}

describe('campos de cuidado do cliente assistido', () => {
  it('exibe o IMC calculado e os campos de saude', () => {
    render(<CareHarness />);

    expect(screen.getByText('25.71')).toBeInTheDocument();
    expect(screen.getByLabelText(/Motivo do cuidado/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Medicamentos em uso/)).toBeInTheDocument();
  });

  it('apresenta a sugestao de prontuario e permite escolha da familia', () => {
    render(<ResponsibleHarness />);

    expect(screen.getByText(/Sugestao atual: Tipo 3/)).toBeInTheDocument();
    expect(screen.getByLabelText('Escolha da familia')).toBeInTheDocument();
  });
});
