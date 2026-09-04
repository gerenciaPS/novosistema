import type { ReactNode } from 'react';

interface AuthPanelProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthPanel({ title, description, children, footer }: AuthPanelProps) {
  return (
    <section className="w-full rounded-lg border border-border bg-bg-elevated p-4">
      <div>
        <h2 className="text-[22px] font-semibold text-primary">{title}</h2>
        <p className="mt-2 text-[13px] leading-[1.45] text-text-muted">{description}</p>
      </div>
      <div className="mt-4">{children}</div>
      {footer && <div className="mt-4 border-t border-border pt-4 text-[13px]">{footer}</div>}
    </section>
  );
}
