import { Moon, Monitor, Sun } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { aplicarTema, type Theme, useThemeStore } from '@/lib/theme';

const options: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Tema claro', icon: Sun },
  { value: 'dark', label: 'Tema escuro', icon: Moon },
  { value: 'system', label: 'Tema do sistema', icon: Monitor },
];

export function ThemeToggle() {
  const { theme, setTheme } = useThemeStore();

  useEffect(() => {
    aplicarTema(theme);
  }, [theme]);

  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-bg p-1 shadow-sm">
      {options.map((option) => {
        const Icon = option.icon;
        const isActive = option.value === theme;

        return (
          <Button
            key={option.value}
            aria-label={option.label}
            aria-pressed={isActive}
            size="sm"
            title={option.label}
            variant={isActive ? 'default' : 'ghost'}
            onClick={() => setTheme(option.value)}
          >
            <Icon aria-hidden="true" className="size-4" />
          </Button>
        );
      })}
    </div>
  );
}
