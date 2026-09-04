import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PaymentMethodSelector } from './PaymentMethodSelector';

describe('PaymentMethodSelector', () => {
  it('explica os metodos e permite escolher boleto', async () => {
    const onChange = vi.fn();
    render(<PaymentMethodSelector value="PIX" onChange={onChange} />);
    expect(screen.getByText(/QR Code e codigo copia e cola/i)).toBeInTheDocument();
    expect(screen.getByText(/dados somente na pagina segura do Asaas/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Boleto/i }));
    expect(onChange).toHaveBeenCalledWith('BOLETO');
  });
});
