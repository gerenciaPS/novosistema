import { Eye, EyeOff } from 'lucide-react';
import { useState, type InputHTMLAttributes } from 'react';

import { Button } from '@/components/ui/button';

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
}

export function PasswordField({ id, label, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="grid gap-2 text-[13px] font-semibold" htmlFor={id}>
      {label}
      <span className="relative">
        <input
          {...props}
          id={id}
          type={visible ? 'text' : 'password'}
          className="min-h-10 w-full rounded-md border border-border bg-bg-elevated px-3 pr-12 text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
        />
        <Button
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          className="absolute right-0 top-0 size-11 min-h-11 px-0"
          size="sm"
          title={visible ? 'Ocultar senha' : 'Mostrar senha'}
          type="button"
          variant="ghost"
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="size-4" />
          ) : (
            <Eye aria-hidden="true" className="size-4" />
          )}
        </Button>
      </span>
    </label>
  );
}
