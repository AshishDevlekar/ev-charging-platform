import type { SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export default function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-10 rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none transition-colors',
        'focus:border-brand focus:ring-2 focus:ring-brand/20',
        className,
      )}
      {...rest}
    />
  );
}