import { getInitials } from '../../utils/format';

export function Avatar({ name, size = 'sm' }) {
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-11 w-11 text-sm',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)] ${sizes[size] || sizes.sm}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
