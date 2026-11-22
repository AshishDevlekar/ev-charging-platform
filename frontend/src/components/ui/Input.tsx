import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export default function Input({ label, error, id, className, ...rest }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <input
        id={inputId}
        className={cn(
          'h-10 w-full rounded-lg border bg-surface px-3 text-sm text-fg outline-none transition-colors',
          'placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20',
          error ? 'border-danger' : 'border-line',
          className,
        )}
        aria-invalid={error ? true : undefined}
        {...rest}
      />
      {error && <p className="text-xs text-danger-text">{error}</p>}
    </div>
  );
}