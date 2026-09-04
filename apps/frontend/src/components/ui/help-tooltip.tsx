import { CircleHelp } from 'lucide-react';
import { useId, useState } from 'react';

interface HelpTooltipProps {
  label: string;
  text: string;
}

export function HelpTooltip({ label, text }: HelpTooltipProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        aria-label={`Ajuda sobre ${label}`}
        className="inline-flex size-7 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface hover:text-primary focus-visible:text-primary"
        type="button"
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}
      >
        <CircleHelp aria-hidden="true" className="size-4" />
      </button>
      {open && (
        <span
          className="absolute left-1/2 top-full z-50 mt-1.5 w-64 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border border-primary/20 bg-primary px-3 py-2 text-xs font-normal leading-relaxed text-primary-foreground"
          id={tooltipId}
          role="tooltip"
        >
          {text}
        </span>
      )}
    </span>
  );
}
