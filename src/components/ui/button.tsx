import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variantClasses = {
      primary:
        'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] hover:brightness-105 hover:shadow-[0_0_24px_rgba(124,92,255,0.28)] active:scale-[0.99]',
      secondary:
        'border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--text-primary)] hover:bg-[var(--surface-3)]',
      ghost:
        'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]',
      danger:
        'bg-[#DC2626] dark:bg-[#F0615E] text-white dark:text-[#14102A] hover:brightness-110',
    }[variant];

    const sizeClasses = {
      sm: 'h-8 px-3 rounded-[10px] text-[12px]',
      md: 'h-10 px-4 rounded-[12px] text-[13px]',
      icon: 'h-9 w-9 rounded-[10px]',
    }[size];

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]',
          variantClasses,
          sizeClasses,
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
