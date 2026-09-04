import type { MetodoPagamento } from '@quero-cuidar/shared';
import { Banknote, CreditCard, QrCode } from 'lucide-react';

const methods: Array<{
  value: MetodoPagamento;
  label: string;
  description: string;
  icon: typeof QrCode;
}> = [
  {
    value: 'PIX',
    label: 'Pix',
    description: 'QR Code e codigo copia e cola para pagamento imediato.',
    icon: QrCode,
  },
  {
    value: 'BOLETO',
    label: 'Boleto',
    description: 'Abra o boleto seguro hospedado pelo Asaas.',
    icon: Banknote,
  },
  {
    value: 'CREDIT_CARD',
    label: 'Cartao de credito',
    description: 'Informe os dados somente na pagina segura do Asaas.',
    icon: CreditCard,
  },
];

interface PaymentMethodSelectorProps {
  value: MetodoPagamento;
  onChange: (value: MetodoPagamento) => void;
}

export function PaymentMethodSelector({ value, onChange }: PaymentMethodSelectorProps) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold">Como deseja pagar?</legend>
      <div className="grid gap-3 md:grid-cols-3">
        {methods.map((method) => {
          const Icon = method.icon;
          return (
            <label
              className={`flex min-h-32 cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors ${
                value === method.value ? 'border-primary bg-primary-50' : 'border-border bg-bg'
              }`}
              key={method.value}
            >
              <input
                className="mt-1"
                name="metodo-pagamento"
                type="radio"
                value={method.value}
                checked={value === method.value}
                onChange={() => onChange(method.value)}
              />
              <span>
                <span className="flex items-center gap-2 font-medium">
                  <Icon aria-hidden="true" className="size-5 text-primary" />
                  {method.label}
                </span>
                <span className="mt-2 block text-sm leading-6 text-text-muted">
                  {method.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
