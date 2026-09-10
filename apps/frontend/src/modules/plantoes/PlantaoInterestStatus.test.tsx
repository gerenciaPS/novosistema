import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PlantaoInterestStatus } from './PlantaoInterestStatus';

describe('PlantaoInterestStatus', () => {
  it('informa que o interesse ja foi enviado', () => {
    render(<PlantaoInterestStatus status="manifestado" />);

    expect(screen.getByRole('status')).toHaveTextContent('Interesse enviado');
    expect(screen.getByRole('status')).toHaveTextContent('manifestado');
  });

  it('nao ocupa espaco sem interesse do usuario', () => {
    const { container } = render(<PlantaoInterestStatus status={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
